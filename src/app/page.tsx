import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { VinylDisc } from "@/components/VinylDisc";

export default async function LandingPage() {
  const session = await auth();
  if (session?.accessToken && session.error !== "RefreshTokenError") {
    redirect("/dashboard");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-14 px-6 py-20">
      <div className="flex flex-col gap-8 md:flex-row md:items-center md:gap-16">
        <div className="flex-1">
          <p className="font-mono text-xs tracking-[0.3em] text-amber uppercase">
            Vibecrate
          </p>
          <h1 className="mt-4 font-display text-5xl leading-[1.05] font-semibold tracking-tight md:text-6xl">
            Your playlists are a mess. Dig them out of the crate.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted">
            Vibecrate scans your Spotify library, finds duplicate tracks and
            near-identical playlists, scores every playlist&apos;s health, and
            cleans it all up in one click — with undo.
          </p>
          <form
            action={async () => {
              "use server";
              await signIn("spotify", { redirectTo: "/dashboard" });
            }}
            className="mt-10"
          >
            <button
              type="submit"
              className="rounded-full bg-amber px-7 py-3.5 font-medium text-[#131118] transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              Connect Spotify
            </button>
          </form>
          <p className="mt-4 font-mono text-xs text-muted">
            Read + playlist-edit scopes only. Nothing is stored server-side.
          </p>
        </div>
        <div className="hidden shrink-0 md:block" aria-hidden>
          <VinylDisc score={92} grade="A" size={260} spinning />
        </div>
      </div>

      <ul className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
        {[
          ["Duplicate radar", "Exact and fuzzy matches — remasters, radio edits, re-adds."],
          ["Health score", "Cleanliness, freshness, variety and size, graded A to D."],
          ["Safe merges", "Merges create a new playlist. Sources are never touched."],
        ].map(([title, body]) => (
          <li key={title} className="bg-surface p-6">
            <h2 className="font-display text-lg font-semibold">{title}</h2>
            <p className="mt-2 text-sm text-muted">{body}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
