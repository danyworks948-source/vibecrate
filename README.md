# Vibecrate

Vibecrate is a Spotify library organizer. It scans your playlists, finds
duplicate tracks and near-identical playlists, scores each playlist's
health, and cleans it all up with one click — with undo.

> Built as a portfolio project. The goal was to ship something that looks
> and behaves like a real product rather than a demo: real OAuth with
> refresh-token rotation, real Spotify writes with snapshot-pinned
> concurrency control, real undo, real tests.

## Features

- **Spotify OAuth** with server-side token refresh — access tokens never
  reach the client, refresh tokens rotate automatically.
- **Duplicate detection** — two-pass detector that finds exact re-adds
  and fuzzy matches like remasters, radio edits, and album-vs-single
  versions of the same recording.
- **Health scoring** — every playlist gets an A–D grade based on
  cleanliness, availability, freshness, variety, and size, each with an
  explanation of what dragged the score down.
- **Overlap analysis** — Jaccard similarity across your owned playlists
  surfaces "you have three versions of the same crate" cases.
- **Safe merging** — merging creates a **new** private playlist from the
  union of the sources. Nothing is destroyed; sources are yours to
  delete when you're happy.
- **One-click dedupe with undo** — the removal manifest is returned to
  the client so restore is a real operation, not a promise.
- **Full track browser** — search, sort, paginate, batch-remove,
  drag-to-reorder, and jump-to-top/bottom for any playlist you own.
- **AI naming** — optional Claude-powered name + description
  suggestions.
- **Report export** — download a JSON snapshot of any playlist's stats
  and duplicate findings.
- **Dark / light themes**, keyboard focus outlines, `prefers-reduced-motion`
  respected, mobile-friendly layout.

## A note on Spotify's audio features

You may notice this project does **not** include BPM analysis, mood
breakdown, or danceability charts. That's not a scope decision — in
November 2024 Spotify deprecated public access to
`/v1/audio-features`, `/v1/audio-analysis`, related recommendation
endpoints, and 30-second preview URLs for apps in Development Mode.
Any Vibecrate-style project claiming to compute mood or tempo from the
Spotify API on a new account today would either be lying or querying a
non-Spotify source. Vibecrate leans instead into what the current API
does surface well: playlist structure, artist genres, release-year
distribution, popularity, and duplicate detection.

## Getting started

### Prerequisites

- Node 20 or newer
- A Spotify Developer account (free)

### 1. Register a Spotify app

1. Go to <https://developer.spotify.com/dashboard> and create an app.
2. Under **Redirect URIs**, add:
   - Dev: `http://127.0.0.1:3000/api/auth/callback/spotify`
   - Prod: `https://<your-domain>/api/auth/callback/spotify`
3. Copy the **Client ID** and **Client Secret**.

Note: Spotify apps start in **Development Mode**, which allows only
users you list under **User Management**. Add your own Spotify email
there. Moving to Extended Access requires a Spotify review.

### 2. Set up the project

```bash
git clone https://github.com/DanyVX/vibecrate.git
cd vibecrate
npm install
cp .env.example .env.local
```

Edit `.env.local` and fill in the required variables — see
`.env.example` for the annotated list. At minimum you need
`AUTH_SPOTIFY_ID`, `AUTH_SPOTIFY_SECRET`, and `AUTH_SECRET`.

### 3. Run

```bash
npm run dev
# open http://127.0.0.1:3000
```

Use `127.0.0.1`, not `localhost` — Spotify's redirect URI matching
compares them as different origins.

## Scripts

| Script              | What it does                             |
| ------------------- | ---------------------------------------- |
| `npm run dev`       | Development server with hot reload       |
| `npm run build`     | Production build                         |
| `npm start`         | Serve the production build               |
| `npm run lint`      | ESLint                                   |
| `npm run typecheck` | `tsc --noEmit`                           |
| `npm test`          | Vitest unit tests                        |

## AI naming

The "Suggest name & description" button on the playlist page calls
Claude via the Anthropic API. It's optional — if `ANTHROPIC_API_KEY`
is not set, the button hides itself rather than showing a broken
control. Get a key at <https://console.anthropic.com>.

The default model is `claude-haiku-4-5-20251001` because naming is a
short, bounded-creativity task that doesn't need a larger model.
Override with `ANTHROPIC_MODEL` if you want to.

Only a compact summary (top artists, top genres, decade spread, track
count) is sent — never the full track list.

## Architecture

```
src/
├─ app/
│  ├─ (app)/                       ← authenticated app shell
│  │  ├─ dashboard/page.tsx        ← playlist grid
│  │  ├─ duplicates/page.tsx       ← cross-playlist overlap
│  │  ├─ playlist/[id]/page.tsx    ← health, stats, tracks, cleaning
│  │  ├─ layout.tsx / loading.tsx / error.tsx
│  ├─ api/
│  │  ├─ auth/[...nextauth]/       ← NextAuth v5 handler
│  │  └─ playlists/
│  │     ├─ [id]/dedupe            ← one-click dedupe + undo manifest
│  │     ├─ [id]/details           ← rename / update description
│  │     ├─ [id]/reorder           ← single-track drag-to-reorder
│  │     ├─ [id]/restore           ← undo dedupe
│  │     ├─ [id]/suggest           ← AI naming
│  │     ├─ [id]/tracks/remove     ← manual batch removal
│  │     └─ merge                  ← non-destructive multi-playlist merge
│  ├─ page.tsx / not-found.tsx / layout.tsx
├─ auth.ts                         ← NextAuth config + refresh rotation
├─ components/                     ← client components
├─ lib/
│  ├─ ai/naming.ts                 ← Anthropic client (server-only)
│  ├─ analysis/
│  │  ├─ duplicates.ts             ← two-pass detector + removal plan
│  │  ├─ health.ts                 ← composite 5-component score
│  │  ├─ normalize.ts              ← fuzzy-match key derivation
│  │  ├─ similarity.ts             ← Jaccard + forgotten tracks
│  │  └─ stats.ts                  ← artists, decades, genres, timeline
│  ├─ spotify/
│  │  ├─ api.ts                    ← high-level operations
│  │  ├─ client.ts                 ← fetch wrapper, 429/5xx retries, pagination
│  │  ├─ reorder.ts                ← pure payload math (unit-tested)
│  │  └─ types.ts                  ← narrow typing of the endpoints used
│  ├─ server/session.ts            ← page + API guards
│  ├─ env.ts                       ← fail-fast startup env validation
│  └─ track-row.ts                 ← shared server↔client row shape
```

### Design decisions worth calling out

**Snapshot-pinned writes.** Every mutation that removes or reorders
tracks pins itself to Spotify's `snapshot_id` for the playlist it read.
If the playlist changed between the read and the write, the API
rejects the write instead of silently mutating the wrong positions.

**Server-side recomputation.** `/dedupe` never trusts a client-supplied
removal list — it re-fetches the playlist and recomputes duplicates
inside the route. The client can't be tricked into removing arbitrary
tracks by a modified request body.

**Refresh-token rotation.** Spotify access tokens are one-hour lived.
The `jwt` callback in `auth.ts` proactively refreshes 60 seconds before
expiry and accepts a rotated refresh token in the response. If refresh
fails outright, the session is flagged with `error: "RefreshTokenError"`
and the guards bounce it back to sign-in.

**Non-destructive merges.** Merging creates a new private playlist.
Sources are never modified — the user deletes them in Spotify's own UI
when they're satisfied. This is the safest UX for an operation that
would otherwise feel irreversible.

**Undo as a real operation.** Dedupe returns the removed URIs to the
client. Undo re-adds them via `/restore`. They land at the end of the
playlist rather than their original positions — Spotify's add endpoint
can't restore per-track positions, and the UI says so honestly instead
of pretending otherwise.

**Pure functions for tricky math.** Spotify's reorder endpoint has a
famously off-by-one `insert_before` contract. That math lives in a
dedicated `reorder.ts` module with unit tests that cover the edge
cases so a future refactor can't quietly break it.

## Testing

```bash
npm test
```

20 unit tests covering the analysis engine (duplicate detection,
health scoring, similarity) and the reorder-payload math. The Spotify
API client and route handlers are covered by TypeScript at compile
time and by the CI production build; end-to-end auth testing needs a
live Spotify account and isn't in the test suite.

## Deployment

### Vercel

1. Push to GitHub.
2. Import the repo on Vercel.
3. Add the environment variables from `.env.example`.
4. Add your Vercel URL as a Redirect URI in the Spotify dashboard.

### Docker

```bash
docker compose up --build
```

The Dockerfile is a multi-stage build using Next.js `standalone`
output, so the runtime image contains only the compiled server and its
runtime dependencies (no dev tooling, no source). Provide the env vars
via `docker-compose.yml`, an env file, or your orchestrator.

## Security

- No secrets are ever exposed to the client. Access tokens are held in
  the encrypted NextAuth JWT and read server-side.
- All Spotify writes are made server-side from route handlers guarded
  by session validation.
- Request bodies are validated (URI shape, integer indices, length
  caps) before any Spotify call.
- Startup fails fast if required env vars are missing.
- No user data is persisted server-side — Vibecrate is a stateless
  client on top of Spotify's API.

## Roadmap

Ideas that didn't ship in v1 but could go in next:

- Cover-art generation via image models.
- Bulk cleanup across many playlists at once, backed by a job queue.
- Playlist snapshots as a first-class undo history (beyond the
  single-operation undo we have now).
- Recommendation-driven "smart" playlist suggestions (blocked on
  Spotify reopening `/recommendations`).

## License

MIT. See [LICENSE](./LICENSE).
