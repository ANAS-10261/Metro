import { useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import {
  BarChart3,
  HelpCircle,
  Info,
  Scale,
  Shield,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { AppHeader } from "./components/AppHeader";
import { CompareBar } from "./components/CompareBar";
import { DemoDataBanner } from "./components/DemoDataBanner";
import { FeedbackHost } from "./components/FeedbackHost";
import {
  InstallPromptBanner,
  SplashScreen,
} from "./components/InstallAndSplash";
import { MyParkingBar } from "./components/MyParkingBar";
import { OutcomeCheckBanner } from "./components/OutcomeCheckBanner";
import { AdminTokenProvider } from "./context/AdminTokenContext";
import { CompareProvider } from "./context/CompareContext";
import { FeedbackProvider } from "./context/FeedbackContext";
import { OutcomeCheckProvider } from "./context/OutcomeCheckContext";
import { ParkTimerProvider } from "./context/ParkTimerContext";
import { PreferencesProvider } from "./context/PreferencesContext";
import { SavedLanesProvider } from "./context/SavedLanesContext";
import { TripProvider } from "./context/TripContext";
import { AdminDemandPage } from "./pages/AdminDemandPage";
import { AdminPage } from "./pages/AdminPage";
import { AdminQrPage } from "./pages/AdminQrPage";
import { ComparePage } from "./pages/ComparePage";
import { FieldCheckPage } from "./pages/FieldCheckPage";
import { HomePage } from "./pages/HomePage";
import { ImpactPage } from "./pages/ImpactPage";
import { AboutPage, PrivacyPage } from "./pages/InfoPages";
import { LandingPage } from "./pages/LandingPage";
import { LocationPermissionPage } from "./pages/LocationPermissionPage";
import { MyReportsPage } from "./pages/MyReportsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OfflinePage } from "./pages/OfflinePage";
import { PartnerPage } from "./pages/PartnerPage";
import { ReportPage } from "./pages/ReportPage";
import { SavedLanesPage } from "./pages/SavedLanesPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SpotDetailPage } from "./pages/SpotDetailPage";
import { SuggestLanePage } from "./pages/SuggestLanePage";
import { VerifyPage } from "./pages/VerifyPage";

function AppShell() {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <SplashScreen />
      <AppHeader />
      <DemoDataBanner />
      <MyParkingBar />

      {isOffline && (
        <aside
          role="alert"
          className="border-b px-4 py-2 text-center text-sm font-bold"
          style={{
            backgroundColor: "var(--color-status-recent-bg)",
            borderColor: "var(--color-demo-banner-border)",
            color: "var(--color-status-recent-text)",
          }}
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              You appear to be offline.{" "}
              <Link to="/offline" className="underline">
                View offline options
              </Link>
            </span>
          </span>
        </aside>
      )}

      <OutcomeCheckBanner />
      <InstallPromptBanner />

      <div className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/explore" element={<HomePage />} />
          <Route path="/location" element={<LocationPermissionPage />} />
          <Route path="/spot/:id" element={<SpotDetailPage />} />
          <Route path="/spot/:id/report" element={<ReportPage />} />
          <Route path="/saved" element={<SavedLanesPage />} />
          <Route path="/my-reports" element={<MyReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/suggest" element={<SuggestLanePage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/verify" element={<VerifyPage />} />
          <Route
            path="/how-we-verify"
            element={<Navigate to="/verify" replace />}
          />
          <Route path="/impact" element={<ImpactPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/field-check" element={<FieldCheckPage />} />
          <Route path="/admin/qr" element={<AdminQrPage />} />
          <Route path="/admin/demand" element={<AdminDemandPage />} />
          <Route path="/partner/:token" element={<PartnerPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/offline" element={<OfflinePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>

      <CompareBar />

      <footer
        className="print:hidden mt-8 border-t"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-subtle)",
        }}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm">
          <span style={{ color: "var(--color-text-secondary)" }}>
            Lane Spot · ParkEase Nagpur · Dharampeth Pilot (Demo data)
          </span>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-1"
          >
            <Link
              to="/privacy"
              className="tap-target inline-flex items-center gap-1 rounded-lg px-3 font-semibold underline"
              style={{ color: "var(--color-text-primary)" }}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Privacy</span>
            </Link>
            <Link
              to="/verify"
              className="tap-target inline-flex items-center gap-1 rounded-lg px-3 font-semibold underline"
              style={{ color: "var(--color-text-primary)" }}
            >
              <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>How we verify</span>
            </Link>
            <Link
              to="/about"
              className="tap-target inline-flex items-center gap-1 rounded-lg px-3 font-semibold underline"
              style={{ color: "var(--color-text-primary)" }}
            >
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>About</span>
            </Link>
            <Link
              to="/compare"
              className="tap-target inline-flex items-center gap-1 rounded-lg px-3 font-semibold underline"
              style={{ color: "var(--color-text-primary)" }}
            >
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Compare</span>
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

      <FeedbackHost />
    </div>
  );
}

export function App() {
  return (
    <PreferencesProvider>
      <SavedLanesProvider>
        <TripProvider>
          <ParkTimerProvider>
            <OutcomeCheckProvider>
              <CompareProvider>
                <AdminTokenProvider>
                  <FeedbackProvider>
                    <BrowserRouter>
                      <AppShell />
                    </BrowserRouter>
                  </FeedbackProvider>
                </AdminTokenProvider>
              </CompareProvider>
            </OutcomeCheckProvider>
          </ParkTimerProvider>
        </TripProvider>
      </SavedLanesProvider>
    </PreferencesProvider>
  );
}

export default App;
