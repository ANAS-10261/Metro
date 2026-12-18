import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { BarChart3, HelpCircle, Shield } from "lucide-react";
import { AppHeader } from "./components/AppHeader";
import { DemoDataBanner } from "./components/DemoDataBanner";
import { AdminPage } from "./pages/AdminPage";
import { HomePage } from "./pages/HomePage";
import { ImpactPage } from "./pages/ImpactPage";
import { ReportPage } from "./pages/ReportPage";
import { SpotDetailPage } from "./pages/SpotDetailPage";
import { VerifyPage } from "./pages/VerifyPage";

export function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <DemoDataBanner />
        <div className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/spot/:id" element={<SpotDetailPage />} />
            <Route path="/spot/:id/report" element={<ReportPage />} />
            <Route path="/verify" element={<VerifyPage />} />
            <Route
              path="/how-we-verify"
              element={<Navigate to="/verify" replace />}
            />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/impact" element={<ImpactPage />} />
          </Routes>
        </div>

        <footer
          className="mt-8 border-t"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
          }}
        >
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span style={{ color: "var(--color-text-secondary)" }}>
              ParkEase Nagpur · Dharampeth hackathon pilot (Demo data)
            </span>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-1"
            >
              <Link
                to="/verify"
                className="tap-target inline-flex items-center gap-1 rounded-lg px-3 font-semibold underline"
                style={{ color: "var(--color-text-primary)" }}
              >
                <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>How we verify</span>
              </Link>
              <Link
                to="/impact"
                className="tap-target inline-flex items-center gap-1 rounded-lg px-3 font-semibold underline"
                style={{ color: "var(--color-text-primary)" }}
              >
                <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Impact</span>
              </Link>
              <Link
                to="/admin"
                className="tap-target inline-flex items-center gap-1 rounded-lg px-3 font-semibold underline"
                style={{ color: "var(--color-text-primary)" }}
              >
                <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Demo admin</span>
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;
