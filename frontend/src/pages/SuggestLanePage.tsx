import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Info,
  Loader2,
  PlusCircle,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { submitLaneSuggestion } from "../lib/api";
import { getAnonymousDeviceId } from "../lib/deviceId";
import type { AllowedVehicles, CreateSuggestionResponse } from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { useFeedback } from "../context/FeedbackContext";

const VEHICLE_OPTIONS: { value: AllowedVehicles; label: string }[] = [
  { value: "2W", label: "Two-wheelers (2W)" },
  { value: "4W", label: "Cars (4W)" },
  { value: "2W/4W", label: "Both 2W & 4W" },
];

export function SuggestLanePage() {
  const { showToast } = useFeedback();

  const [landmark, setLandmark] = useState("");
  const [vehicleType, setVehicleType] = useState<AllowedVehicles>("2W/4W");
  const [rules, setRules] = useState("");
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<CreateSuggestionResponse | null>(
    null
  );

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoName(file.name);
    try {
      const url = URL.createObjectURL(file);
      setPhotoPreviewUrl(url);
    } catch {
      setPhotoPreviewUrl(null);
    }
  }

  function clearPhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoName(null);
    setPhotoPreviewUrl(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (landmark.trim().length < 3) {
      setError("Please describe a nearby landmark (at least 3 characters).");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const res = await submitLaneSuggestion({
        landmark: landmark.trim(),
        vehicleType,
        rules: rules.trim(),
        photoName,
        deviceId: getAnonymousDeviceId(),
      });
      setSubmitted(res);
      showToast({
        variant: "success",
        title: "Lane suggestion queued",
        message: "Goes to review, never published automatically.",
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not submit your suggestion. Try again.";
      setError(msg);
      showToast({ variant: "error", title: "Submission failed", message: msg });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4">
        <Link
          to="/explore"
          className="tap-target inline-flex items-center gap-2 rounded-xl border px-4 text-base font-bold no-underline"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
            color: "var(--color-text-primary)",
          }}
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Back to side lanes</span>
        </Link>
      </nav>

      {submitted ? (
        <section
          aria-labelledby="suggest-done-heading"
          className="space-y-4 rounded-3xl border p-6 sm:p-8"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--color-status-open-bg)",
                color: "var(--color-status-open-text)",
              }}
              aria-hidden="true"
            >
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <DemoDataBadge />
          </div>

          <h1 id="suggest-done-heading" className="m-0 text-2xl font-extrabold">
            Suggestion queued for review
          </h1>
          <p
            className="m-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Thank you for sharing{" "}
            <strong style={{ color: "var(--color-text-primary)" }}>
              {submitted.suggestion.landmark}
            </strong>
            . Goes to review, never published automatically. Our team checks
            every suggested lane in person before listing it.
          </p>

          <Link
            to="/explore"
            className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-extrabold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Back to side lanes</span>
          </Link>
        </section>
      ) : (
        <div className="space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
                <PlusCircle
                  className="h-6 w-6 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>नवीन गल्ली सुचवा · Suggest a lane</span>
              </h1>
              <p
                className="mt-1 mb-0 text-base"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Know a usable side lane near Dharampeth? Share it anonymously.
              </p>
            </div>
            <DemoDataBadge />
          </header>

          <aside
            aria-label="Review notice"
            className="flex items-start gap-2 rounded-2xl border px-4 py-3 text-base font-bold"
            style={{
              backgroundColor: "var(--color-demo-banner-bg)",
              borderColor: "var(--color-demo-banner-border)",
              color: "var(--color-demo-text)",
            }}
          >
            <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Goes to review, never published automatically.</span>
          </aside>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-3xl border p-5 sm:p-6"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
            noValidate
          >
            {error && (
              <p
                role="alert"
                className="m-0 rounded-xl border px-4 py-3 text-base font-bold"
                style={{
                  backgroundColor: "var(--color-status-full-bg)",
                  borderColor: "var(--color-status-full-marker)",
                  color: "var(--color-status-full-text)",
                }}
              >
                {error}
              </p>
            )}

            <div>
              <label
                htmlFor="suggest-landmark"
                className="mb-1.5 block text-base font-bold"
              >
                Lane landmark <span aria-hidden="true">*</span>
              </label>
              <input
                id="suggest-landmark"
                type="text"
                required
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g., Side lane beside corner pharmacy off WHC Road"
                className="tap-target w-full rounded-xl border px-4 text-base"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              />
            </div>

            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2 p-0 text-base font-bold">
                Vehicle type
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {VEHICLE_OPTIONS.map((opt) => {
                  const selected = vehicleType === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className="tap-target radio-option-card flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 text-base font-semibold"
                      style={
                        selected
                          ? {
                              backgroundColor: "var(--color-demo-banner-bg)",
                              borderColor: "var(--color-accent)",
                            }
                          : {
                              backgroundColor: "var(--color-bg-page)",
                              borderColor: "var(--color-border-subtle)",
                            }
                      }
                    >
                      <input
                        type="radio"
                        name="suggestVehicle"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setVehicleType(opt.value)}
                        className="h-5 w-5 shrink-0"
                        style={{ accentColor: "var(--color-header-bg)" }}
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="suggest-rules"
                className="mb-1.5 block text-base font-bold"
              >
                Rules you know
              </label>
              <textarea
                id="suggest-rules"
                rows={3}
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                placeholder="e.g., Single-side parking, keep residential gates clear, evening peak busy"
                className="w-full rounded-xl border p-4 text-base"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              />
            </div>

            <div>
              <label
                htmlFor="suggest-photo"
                className="mb-1.5 block text-base font-bold"
              >
                Optional photo (signboard or lane entrance)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="suggest-photo"
                  className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 text-base font-bold"
                  style={{
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-card)",
                    color: "var(--color-text-primary)",
                  }}
                >
                  <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{photoName ? "Change photo" : "Choose photo"}</span>
                </label>
                <input
                  id="suggest-photo"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
                {photoName && (
                  <button
                    type="button"
                    onClick={clearPhoto}
                    className="tap-target inline-flex items-center gap-1 rounded-xl border px-3 text-sm font-bold"
                    style={{
                      backgroundColor: "var(--color-bg-surface)",
                      borderColor: "var(--color-border-subtle)",
                      color: "var(--color-text-primary)",
                    }}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>Remove ({photoName})</span>
                  </button>
                )}
              </div>

              {photoPreviewUrl && (
                <img
                  src={photoPreviewUrl}
                  alt="Selected lane preview"
                  className="mt-3 max-h-48 rounded-xl border object-cover"
                  style={{ borderColor: "var(--color-border-subtle)" }}
                />
              )}
            </div>

            <p
              className="m-0 flex items-start gap-2 text-sm"
              style={{ color: "var(--color-text-secondary)" }}
            >
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <span>
                No name or phone number needed. Goes to review, never published
                automatically.
              </span>
            </p>

            <button
              type="submit"
              disabled={isSubmitting}
              className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-extrabold disabled:opacity-60"
              style={{
                backgroundColor: "var(--color-accent)",
                color: "var(--color-accent-text)",
              }}
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    className="h-5 w-5 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                  <span>Sending suggestion...</span>
                </>
              ) : (
                <>
                  <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Submit lane for review</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
