#!/usr/bin/env bash
# Deploys the account system to Google Cloud Run.
#
#   ./deploy.sh PROJECT_ID [REGION]
#
# The first run asks for the MongoDB connection string and stores it in Secret
# Manager. To replace it later: NEW_DATABASE_SECRET=yes ./deploy.sh PROJECT_ID
set -euo pipefail
cd "$(dirname "$0")"

PROJECT_ID="${1:?Usage: ./deploy.sh PROJECT_ID [REGION]}"
REGION="${2:-northamerica-northeast2}"
SERVICE=account-management
SECRET=account-management-mongodb-uri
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

if ! gc secrets describe "$SECRET" >/dev/null 2>&1; then
  gc secrets create "$SECRET" --replication-policy=automatic
fi
gc secrets add-iam-policy-binding "$SECRET" \
  --member="serviceAccount:${RUN_ACCOUNT}" --role=roles/secretmanager.secretAccessor >/dev/null

saved="$(gc secrets versions list "$SECRET" --filter=state=ENABLED --limit=1 --format='value(name)')"
if [[ -z "$saved" || "${NEW_DATABASE_SECRET:-}" == yes ]]; then
  echo
  echo "Paste the MongoDB connection string, with the password filled in, and press Enter."
  echo "It stays hidden while you paste."
  read -rs uri
  if [[ ! "$uri" =~ ^mongodb(\+srv)?://[^:@/]+:[^@]+@ || "$uri" == *[\<\>]* ]]; then
    echo "That is not a complete connection string. It should look like" >&2
    echo "mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/" >&2
    exit 1
  fi
  printf %s "$uri" | gc secrets versions add "$SECRET" --data-file=-
  unset uri
fi

echo "Building and deploying. This takes a few minutes..."
gc run deploy "$SERVICE" \
  --source=. \
  --region="$REGION" \
  --allow-unauthenticated \
  --service-account="$RUN_ACCOUNT" \
  --build-service-account="projects/${PROJECT_ID}/serviceAccounts/${BUILD_ACCOUNT}" \
  --set-secrets="MONGODB_URI=${SECRET}:latest" \
  --memory=512Mi \
  --max-instances=3

url="$(gc run services describe "$SERVICE" --region="$REGION" --format='value(status.url)')"
curl --fail --silent --show-error "${url}/api/health" >/dev/null
echo
echo "The sign-in page is live at ${url}/sign_in"
