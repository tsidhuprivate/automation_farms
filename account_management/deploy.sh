#!/usr/bin/env bash
# Deploys the account system to Google Cloud Run.
#
#   ./deploy.sh PROJECT_ID [REGION]
#
# Asks for any secret it does not have yet and stores it in Secret Manager. To
# replace the stored ones: REPLACE_SECRETS=yes ./deploy.sh PROJECT_ID [REGION]
set -euo pipefail
cd "$(dirname "$0")"

PROJECT_ID="${1:?Usage: ./deploy.sh PROJECT_ID [REGION]}"
REGION="${2:-northamerica-northeast2}"
SERVICE=account-management
RUN_ACCOUNT="account-management-run@${PROJECT_ID}.iam.gserviceaccount.com"
BUILD_ACCOUNT="account-management-build@${PROJECT_ID}.iam.gserviceaccount.com"

gc() { gcloud --project="$PROJECT_ID" --quiet "$@"; }

echo "Checking billing on ${PROJECT_ID}..."
gc services enable cloudbilling.googleapis.com
if [[ "$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingEnabled)')" != True ]]; then
  echo "Billing is off. Turn it on, then run this again:" >&2
  echo "https://console.cloud.google.com/billing/linkedaccount?project=${PROJECT_ID}" >&2
  exit 1
fi

echo "Turning on the Google Cloud services this needs..."
gc services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com secretmanager.googleapis.com iam.googleapis.com

ensure_service_account() {
  local email="$1"
  gc iam service-accounts describe "$email" >/dev/null 2>&1 && return
  gc iam service-accounts create "${email%%@*}"
  # New service accounts take a moment to become usable.
  for _ in {1..12}; do
    gc iam service-accounts describe "$email" >/dev/null 2>&1 && sleep 10 && return
    sleep 5
  done
}
ensure_service_account "$RUN_ACCOUNT"
ensure_service_account "$BUILD_ACCOUNT"
gc projects add-iam-policy-binding "$PROJECT_ID" --condition=None \
  --member="serviceAccount:${BUILD_ACCOUNT}" --role=roles/run.builder >/dev/null

# The address Cloud Run gives this service, which is known before it exists.
project_number="$(gc projects describe "$PROJECT_ID" --format='value(projectNumber)')"
PUBLIC_URL="https://${SERVICE}-${project_number}.${REGION}.run.app"

mounts=()

has_secret() {
  [[ -n "$(gc secrets versions list "$1" --filter=state=ENABLED --limit=1 \
    --format='value(name)' 2>/dev/null)" ]]
}
must_ask() { [[ "${REPLACE_SECRETS:-}" == yes ]] || ! has_secret "$1"; }

save_secret() {
  local name="$1" value="$2"
  gc secrets describe "$name" >/dev/null 2>&1 ||
    gc secrets create "$name" --replication-policy=automatic
  gc secrets add-iam-policy-binding "$name" \
    --member="serviceAccount:${RUN_ACCOUNT}" --role=roles/secretmanager.secretAccessor >/dev/null
  printf %s "$value" | gc secrets versions add "$name" --data-file=-
}
mount_secret() { if has_secret "$2"; then mounts+=("$1=$2:latest"); fi; }

value=
ask() { echo; echo "$1"; read -r value; }
ask_hidden() { echo; echo "$1"; echo "It stays hidden while you paste."; read -rs value; echo; }

if must_ask account-management-mongodb-uri; then
  ask_hidden "Paste the MongoDB connection string, with the password filled in, and press Enter."
  if [[ -z "$value" ]] && has_secret account-management-mongodb-uri; then
    echo "Keeping the saved one."
  elif [[ ! "$value" =~ ^mongodb(\+srv)?://[^:@/]+:[^@]+@ || "$value" == *[\<\>]* ]]; then
    echo "That is not a complete connection string. It should look like" >&2
    echo "mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/" >&2
    exit 1
  else
    save_secret account-management-mongodb-uri "$value"
  fi
fi

if must_ask account-management-google-client-secret; then
  echo
  echo "Google sign-in. Create an OAuth client for a web application at"
  echo "https://console.cloud.google.com/auth/clients?project=${PROJECT_ID}"
  echo "with this authorized redirect URI:"
  echo "${PUBLIC_URL}/api/google/callback"
  ask "Paste its client ID, or press Enter to skip this for now."
  if [[ -n "$value" ]]; then
    client_id="$value"
    ask_hidden "Paste its client secret."
    [[ -n "$value" ]] || { echo "The client secret is missing." >&2; exit 1; }
    save_secret account-management-google-client-id "$client_id"
    save_secret account-management-google-client-secret "$value"
  fi
fi

if must_ask account-management-smtp-url; then
  echo
  echo "Password reset emails. These need an email service, given as an address like"
  echo "smtps://USERNAME:PASSWORD@SERVER:465, with any @ in the username written as %40."
  ask_hidden "Paste it, or press Enter to skip this for now."
  if [[ -n "$value" ]]; then
    [[ "$value" =~ ^smtps?://.+@.+ ]] || { echo "That is not an SMTP address." >&2; exit 1; }
    smtp_url="$value"
    ask "Which email address should the emails come from?"
    [[ "$value" == *@* ]] || { echo "That is not an email address." >&2; exit 1; }
    save_secret account-management-mail-from "automation farms <${value}>"
    save_secret account-management-smtp-url "$smtp_url"
  fi
fi
unset value

mount_secret MONGODB_URI account-management-mongodb-uri
mount_secret GOOGLE_CLIENT_ID account-management-google-client-id
mount_secret GOOGLE_CLIENT_SECRET account-management-google-client-secret
mount_secret SMTP_URL account-management-smtp-url
mount_secret MAIL_FROM account-management-mail-from

echo "Building and deploying. This takes a few minutes..."
gc run deploy "$SERVICE" \
  --source=. \
  --region="$REGION" \
  --allow-unauthenticated \
  --service-account="$RUN_ACCOUNT" \
  --build-service-account="projects/${PROJECT_ID}/serviceAccounts/${BUILD_ACCOUNT}" \
  --set-env-vars="PUBLIC_URL=${PUBLIC_URL}" \
  --set-secrets="$(IFS=,; echo "${mounts[*]}")" \
  --memory=512Mi \
  --max-instances=3

curl --fail --silent --show-error "${PUBLIC_URL}/api/options" >/dev/null
echo
echo "The sign-in page is live at ${PUBLIC_URL}/sign_in"
