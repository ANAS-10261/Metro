import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Loader2,
  LocateFixed,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { ZeroMileMarkerIcon } from "../components/WarliIllustrations";
import { useFeedback } from "../context/FeedbackContext";
import { usePreferences } from "../context/PreferencesContext";

export function LocationPermissionPage() {
  const navigate = useNavigate();
  const { setOriginPoint, resetOriginToDharampeth } = usePreferences();
  const { showToast, openDialog } = useFeedback();
  const [isLocating, setIsLocating] = useState(false);

  function handleUseMyLocation() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      resetOriginToDharampeth();
      openDialog({
        variant: "error",
        title: "Location unavailable",
        message:
          "This browser does not support location access. Starting from Dharampeth chowk instead.",
      });
      navigate("/explore");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setOriginPoint(
          {
            name: "Your current location",
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          },
          true
        );
        showToast({
          variant: "success",
          title: "Location set",
          message: "Walking distances now measure from your current spot.",
        });
        navigate("/explore");
      },
      () => {
        setIsLocating(false);
        resetOriginToDharampeth();
        showToast({
          variant: "rate_limit",
          title: "Starting from Dharampeth chowk",
          message:
            "Location permission was not granted. Using Dharampeth chowk as the reference point.",
        });
        navigate("/explore");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 }
    );
  }

  function handleStartFromDharampeth() {
    resetOriginToDharampeth();
    showToast({
      variant: "success",
      title: "Starting from Dharampeth chowk",
      message: "Showing side lanes around the Dharampeth main road stop.",
    });
    navigate("/explore");
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <section
        aria-labelledby="location-heading"
        className="rounded-3xl border p-6 sm:p-8"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: "var(--color-header-bg)",
              color: "var(--color-demo-bg)",
            }}
            aria-hidden="true"
          >
            <ZeroMileMarkerIcon className="h-8 w-8" />
          </span>
          <DemoDataBadge />
        </div>

        <h1
          id="location-heading"
          className="mt-4 mb-2 text-2xl font-extrabold sm:text-3xl"
        >
          स्थान परवानगी · Choose your starting point
        </h1>

        <p
          className="m-0 text-base"
          style={{ color: "var(--color-text-secondary)" }}
        >
          Why we ask: we only use your location on this device to calculate
          walking distance to nearby Dharampeth side lanes and sort the closest
          ones first.
        </p>

        <ul
          className="mt-4 mb-6 space-y-2 rounded-2xl border p-4 text-base"
          style={{
            backgroundColor: "var(--color-bg-page)",
            borderColor: "var(--color-border-subtle)",
          }}
        >
          <li className="flex items-start gap-2">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0"
              style={{ color: "var(--color-header-bg)" }}
              aria-hidden="true"
            />
            <span>No account, name, or phone number required.</span>
          </li>
          <li className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 h-5 w-5 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>
              Your coordinates are never stored—you can switch to Dharampeth
              chowk at any time.
            </span>
          </li>
        </ul>

        <div className="space-y-3">
          <button
            type="button"
            disabled={isLocating}
            onClick={handleUseMyLocation}
            className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-extrabold disabled:opacity-60"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            {isLocating ? (
              <>
                <Loader2
                  className="h-5 w-5 animate-spin shrink-0"
                  aria-hidden="true"
                />
                <span>Finding your location...</span>
              </>
            ) : (
              <>
                <LocateFixed className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Use my location</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleStartFromDharampeth}
            className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border px-6 py-4 text-base font-bold"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
              color: "var(--color-text-primary)",
            }}
          >
            <MapPin className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Start from Dharampeth chowk instead</span>
          </button>
        </div>
      </section>
    </main>
  );
}
