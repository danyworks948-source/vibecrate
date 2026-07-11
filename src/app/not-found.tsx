import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-32 text-center">
      <h1 className="font-display text-2xl font-semibold">
        This record isn&apos;t in the crate.
      </h1>
      <p className="mt-3 text-sm text-muted">
        The playlist doesn&apos;t exist or you don&apos;t have access to it.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-block rounded-full border border-line px-6 py-2.5 text-sm hover:border-amber"
      >
        Back to your crates
      </Link>
    </div>
  );
}
