import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { SpotifyClient } from "@/lib/spotify/client";

/**
 * Page-level guard: resolves the session or redirects to the
 * sign-in page. Also bounces sessions whose refresh token died
 * (revoked app access) back to sign-in.
 */
export async function requireSession() {
  const session = await auth();
  if (!session?.accessToken || session.error === "RefreshTokenError") {
    redirect("/");
  }
  return session;
}

/** API-route guard: returns a client or null (caller sends 401). */
export async function getApiClient(): Promise<SpotifyClient | null> {
  const session = await auth();
  if (!session?.accessToken || session.error === "RefreshTokenError") {
    return null;
  }
  return new SpotifyClient(session.accessToken);
}
