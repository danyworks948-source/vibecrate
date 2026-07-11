"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export interface PlaylistCardData {
  id: string;
  name: string;
  image: string | null;
  trackCount: number;
  owner: string;
  owned: boolean;
  collaborative: boolean;
}

type SortKey = "name" | "tracks-desc" | "tracks-asc";

const sorters: Record<SortKey, (a: PlaylistCardData, b: PlaylistCardData) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  "tracks-desc": (a, b) => b.trackCount - a.trackCount,
  "tracks-asc": (a, b) => a.trackCount - b.trackCount,
};

export function PlaylistGrid({ playlists }: { playlists: PlaylistCardData[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("name");
  const [ownedOnly, setOwnedOnly] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return playlists
      .filter((p) => (ownedOnly ? p.owned : true))
      .filter((p) => (q ? p.name.toLowerCase().includes(q) : true))
      .sort(sorters[sort]);
  }, [playlists, query, sort, ownedOnly]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search playlists"
          aria-label="Search playlists"
          className="w-full max-w-xs rounded-lg border border-line bg-surface px-3.5 py-2 text-sm placeholder:text-muted focus:border-amber"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort playlists"
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        >
          <option value="name">A → Z</option>
          <option value="tracks-desc">Most tracks</option>
          <option value="tracks-asc">Fewest tracks</option>
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={ownedOnly}
            onChange={(e) => setOwnedOnly(e.target.checked)}
            className="accent-[var(--amber)]"
          />
          Owned by me
        </label>
        <span className="ml-auto font-mono text-xs text-muted">
          {visible.length} of {playlists.length}
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="mt-16 rounded-2xl border border-dashed border-line p-12 text-center">
          <p className="font-display text-lg">Nothing in this crate.</p>
          <p className="mt-2 text-sm text-muted">
            {query
              ? `No playlists match “${query}”. Clear the search to see everything.`
              : "No playlists to show yet. Create one in Spotify and refresh."}
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((p) => (
            <li key={p.id}>
              <Link
                href={`/playlist/${p.id}`}
                className="group block overflow-hidden rounded-xl border border-line bg-surface transition-all hover:-translate-y-0.5 hover:border-amber/60"
              >
                <div className="relative aspect-square bg-raised">
                  {p.image ? (
                    // Raw <img>, not next/image: Spotify's CDN already
                    // serves pre-sized, cached thumbnails, and a library
                    // can have hundreds of these — routing each through
                    // Next's image optimizer adds cost with no upside here.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.image}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center font-display text-4xl text-muted">
                      ♪
                    </div>
                  )}
                  {/* Vinyl edge peeking out on hover — the crate motif. */}
                  <div
                    aria-hidden
                    className="absolute -right-8 top-1/2 h-3/4 w-3/4 -translate-y-1/2 rounded-full bg-[#141118] opacity-0 shadow-lg transition-all duration-300 group-hover:-right-6 group-hover:opacity-100"
                  >
                    <div className="absolute left-1/2 top-1/2 h-1/3 w-1/3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber" />
                  </div>
                </div>
                <div className="p-3.5">
                  <h3 className="truncate font-medium" title={p.name}>
                    {p.name}
                  </h3>
                  <p className="mt-1 flex items-center justify-between font-mono text-xs text-muted">
                    <span>{p.trackCount} tracks</span>
                    {!p.owned && <span title={`By ${p.owner}`}>followed</span>}
                    {p.collaborative && <span>collab</span>}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
