import Link from "next/link";
import Image from "next/image";
import { requireSession } from "@/lib/server/session";
import { signOut } from "@/auth";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireSession();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-ink/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
          <nav className="flex items-center gap-6">
            <Link href="/dashboard" className="font-display text-lg font-bold tracking-tight">
              Vibe<span className="text-amber">crate</span>
            </Link>
            <Link href="/dashboard" className="text-sm text-muted transition-colors hover:text-cream">
              Crates
            </Link>
            <Link href="/duplicates" className="text-sm text-muted transition-colors hover:text-cream">
              Overlap
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {session.user.image && (
              <Image
                src={session.user.image}
                alt=""
                width={32}
                height={32}
                className="rounded-full"
              />
            )}
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button
                type="submit"
                className="text-sm text-muted transition-colors hover:text-cream"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
    </div>
  );
}
