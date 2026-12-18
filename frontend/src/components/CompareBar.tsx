import { Link, useLocation } from "react-router-dom";
import { Scale, X } from "lucide-react";
import { useCompare } from "../context/CompareContext";

export function CompareBar() {
  const { selected, removeCompare, clearCompare } = useCompare();
  const { pathname } = useLocation();

  if (selected.length === 0 || pathname === "/compare") return null;

  const compareHref = `/compare?ids=${selected.map((s) => s.id).join(",")}`;

  return (
    <aside
      aria-label="Compare selected side lanes"
      className="sticky bottom-0 z-[500] border-t shadow-lg"
      style={{
        backgroundColor: "var(--color-header-bg)",
        borderColor: "var(--color-accent)",
        color: "var(--color-header-text)",
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
            <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Compare ({selected.length}/2):</span>
          </span>

          {selected.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                color: "var(--color-text-primary)",
              }}
            >
              <span className="max-w-[160px] truncate">{item.name}</span>
              <button
                type="button"
                onClick={() => removeCompare(item.id)}
                aria-label={`Remove ${item.name} from compare`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full"
                style={{ color: "var(--color-text-secondary)" }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={compareHref}
            className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-extrabold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {selected.length === 2
                ? "Compare side-by-side"
                : "Select 1 more or view"}
            </span>
          </Link>

          <button
            type="button"
            onClick={clearCompare}
            className="tap-target inline-flex items-center justify-center rounded-xl border px-3 text-sm font-bold"
            style={{
              backgroundColor: "transparent",
              borderColor: "var(--color-header-subtext)",
              color: "var(--color-header-text)",
            }}
          >
            Clear
          </button>
        </div>
      </div>
    </aside>
  );
}
