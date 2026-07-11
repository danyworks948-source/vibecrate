import type { Paging } from "./types";

const BASE_URL = "https://api.spotify.com/v1";
const MAX_RETRIES = 3;

export class SpotifyApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly endpoint: string
  ) {
    super(message);
    this.name = "SpotifyApiError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Thin fetch wrapper around the Spotify Web API.
 *
 * Responsibilities:
 * - bearer auth
 * - 429 handling with Retry-After (Spotify's documented backoff contract)
 * - transient 5xx retries with exponential backoff
 * - typed JSON responses
 * - cursorless offset pagination via `getAllPages`
 */
export class SpotifyClient {
  constructor(private readonly accessToken: string) {}

  private async request<T>(
    endpoint: string,
    init: RequestInit = {},
    attempt = 0
  ): Promise<T> {
    const url = endpoint.startsWith("http") ? endpoint : `${BASE_URL}${endpoint}`;

    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
      cache: "no-store",
    });

    if (res.status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get("Retry-After") ?? "1");
      await sleep((retryAfter + 0.2) * 1000);
      return this.request<T>(endpoint, init, attempt + 1);
    }

    if (res.status >= 500 && attempt < MAX_RETRIES) {
      await sleep(2 ** attempt * 500);
      return this.request<T>(endpoint, init, attempt + 1);
    }

    if (!res.ok) {
      let message = res.statusText;
      try {
        const body = (await res.json()) as { error?: { message?: string } };
        message = body.error?.message ?? message;
      } catch {
        /* non-JSON error body; keep statusText */
      }
      throw new SpotifyApiError(res.status, message, endpoint);
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint);
  }

  post<T>(endpoint: string, body: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  put<T>(endpoint: string, body: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  }

  delete<T>(endpoint: string, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: "DELETE",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  /**
   * Drains an offset-paginated endpoint. `path` must accept
   * `offset`/`limit` query params joined with the given separator.
   */
  async getAllPages<T>(path: string, pageSize = 50): Promise<T[]> {
    const items: T[] = [];
    const sep = path.includes("?") ? "&" : "?";
    let next: string | null = `${path}${sep}limit=${pageSize}&offset=0`;

    while (next) {
      const page: Paging<T> = await this.get<Paging<T>>(next);
      items.push(...page.items);
      next = page.next;
    }
    return items;
  }
}
