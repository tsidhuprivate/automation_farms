import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';

// Returns null when Google sign-in has not been set up.
export function createGoogle({ clientId, clientSecret, publicUrl }) {
  if (!clientId || !clientSecret) return null;
  const client = () =>
    new OAuth2Client({ clientId, clientSecret, redirectUri: `${publicUrl}/api/google/callback` });

  return {
    // The verifier proves that whoever finishes signing in is who started it.
    async begin(state) {
      const { codeVerifier, codeChallenge } = await client().generateCodeVerifierAsync();
      const url = client().generateAuthUrl({
        scope: ['openid', 'email'],
        prompt: 'select_account',
        state,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
      });
      return { url, verifier: codeVerifier };
    },

    // Returns Google's permanent ID for the person, and their email if Google has
    // confirmed that it is theirs.
    async finish(code, codeVerifier) {
      const { tokens } = await client().getToken({ code, codeVerifier });
      const ticket = await client().verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      const { sub, email, email_verified: confirmed } = ticket.getPayload();
      return { googleId: sub, email: confirmed ? email : null };
    },
  };
}
