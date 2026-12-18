import { Link } from "react-router-dom";
import { Home, Search } from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { WarliNotFound } from "../components/WarliIllustrations";

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <section
        aria-labelledby="not-found-heading"
        className="rounded-3xl border p-6 text-center sm:p-8"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="mb-3 flex justify-end">
          <DemoDataBadge />
        </div>

        <WarliNotFound className="mx-auto h-40 w-auto" />

        <h1
          id="not-found-heading"
          className="mt-4 mb-2 text-2xl font-extrabold sm:text-3xl"
        >
          ही गल्ली सापडली नाही · Page not found (404)
        </h1>
        <p
          className="mx-auto mt-0 mb-6 max-w-md text-base"
          style={{ color: "var(--color-text-secondary)" }}
        >
          That page doesn&apos;t exist in the Dharampeth pilot. Let&apos;s get
          you back to nearby side lanes.
        </p>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/explore"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-extrabold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>पार्किंग शोधा · Find parking</span>
          </Link>

          <Link
            to="/"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-3 text-base font-bold no-underline"
            style={{
              backgroundColor: "var(--color-bg-page)",
              borderColor: "var(--color-border-card)",
              color: "var(--color-text-primary)",
            }}
          >
            <Home className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
