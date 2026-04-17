import Link from "next/link";

export function SiteNav() {
  return (
    <nav className="border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex max-w-2xl gap-6 px-4 py-3 text-sm font-medium">
        <Link
          className="text-muted-foreground transition-colors hover:text-foreground"
          href="/"
        >
          Email
        </Link>
        <Link
          className="text-muted-foreground transition-colors hover:text-foreground"
          href="/pdf"
        >
          PDF parse
        </Link>
      </div>
    </nav>
  );
}
