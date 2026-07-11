/**
 * Fails fast and loudly at startup if required secrets are missing,
 * instead of letting NextAuth fail obscurely on the first request.
 * Called once from auth.ts.
 */
export function assertRequiredEnv(): void {
  const required = ["AUTH_SECRET", "AUTH_SPOTIFY_ID", "AUTH_SPOTIFY_SECRET"] as const;
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. ` +
        "Copy .env.example to .env.local and fill these in — see the README for how to get Spotify credentials."
    );
  }
}
