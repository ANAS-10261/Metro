import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  fetchSpotById,
  RateLimitError,
  SpotNotFoundError,
  submitReport,
} from "../lib/api";
import { getAnonymousDeviceId } from "../lib/deviceId";
import type {
  CreateReportResponse,
  ParkingSpot,
  ReportType,
  SpotTagKey,
} from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { useFeedback } from "../context/FeedbackContext";

interface ReportOption {
  value: ReportType;
  label: string;
}

const REPORT_OPTIONS: ReportOption[] = [
  { value: "full", label: "The lane is full" },
  { value: "access_blocked", label: "Access is blocked" },
  { value: "rule_changed", label: "A rule changed" },
  { value: "details_incorrect", label: "Details are incorrect" },
  { value: "open", label: "It's open now" },
  { value: "add_tag", label: "Add a tag" },
];

const TAG_OPTIONS: { value: SpotTagKey; label: string }[] = [
  { value: "guard_present", label: "Guard present" },
  { value: "well_lit", label: "Well lit" },
  { value: "narrow_lane", label: "Narrow lane" },
  { value: "shaded", label: "Shaded" },
  { value: "near_clinic_or_atm", label: "Near clinic or ATM" },
];

type PageLoadState = "loading" | "ready" | "not_found" | "error";

export function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast, openDialog } = useFeedback();
  const [loadState, setLoadState] = useState<PageLoadState>("loading");
  const [spot, setSpot] = useState<ParkingSpot | null>(null);
  const [loadError, setLoadError] = useState<string>("");

  const [selectedType, setSelectedType] = useState<ReportType>("full");
  const [selectedTag, setSelectedTag] = useState<SpotTagKey>("well_lit");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>("");
  const [isRateLimited, setIsRateLimited] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<CreateReportResponse | null>(null);

  useEffect(() => {
    if (!id) {
      setLoadState("not_found");
      return;
    }

    const controller = new AbortController();
    setLoadState("loading");
    setLoadError("");

    fetchSpotById(id, controller.signal)
      .then((data) => {
        setSpot(data.spot);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof SpotNotFoundError) {
          setLoadState("not_found");
          return;
        }
        setLoadError(
          err instanceof Error
            ? err.message
            : "Could not load this parking spot."
        );
        setLoadState("error");
      });

    return () => {
      controller.abort();
    };
  }, [id]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!spot || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError("");
    setIsRateLimited(false);

    try {
      const deviceId = getAnonymousDeviceId();
      const response = await submitReport({
        spotId: spot.id,
        type: selectedType,
        deviceId,
        proposedTag: selectedType === "add_tag" ? selectedTag : undefined,
      });
      setSubmitted(response);
      showToast({
        variant: "success",
        title: "Queued for review",
        message: "The listing stays unchanged until reviewed.",
      });
    } catch (err: unknown) {
      if (err instanceof RateLimitError) {
        setIsRateLimited(true);
        setSubmitError(err.message);
        openDialog({
          variant: "rate_limit",
          title: "Please wait before reporting again",
          message: "Please wait 10 minutes before reporting this lane again.",
        });
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not send your report. Check your connection and try again.";
        setSubmitError(msg);
        showToast({ variant: "error", title: "Could not send report", message: msg });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const backHref = id ? `/spot/${id}` : "/";

  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4">
        <Link
          to={backHref}
          className="tap-target inline-flex items-center gap-2 rounded-xl border px-4 text-base font-bold no-underline"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
            color: "var(--color-text-primary)",
          }}
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Back to spot</span>
        </Link>
      </nav>

      {loadState === "loading" && (
        <section
          aria-label="Loading report form"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <Loader2
            className="mx-auto h-8 w-8 animate-spin"
            style={{ color: "var(--color-accent)" }}
            aria-hidden="true"
          />
          <h1 className="mt-3 mb-1 text-xl font-bold">Loading spot details</h1>
          <p
            className="m-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Preparing the update form...
          </p>
        </section>
      )}

      {(loadState === "not_found" || loadState === "error") && (
        <section
          role="alert"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <AlertCircle
            className="mx-auto h-10 w-10"
            style={{ color: "var(--color-status-full-marker)" }}
            aria-hidden="true"
          />
          <h1 className="mt-3 mb-1 text-xl font-bold">
            {loadState === "not_found"
              ? "Spot not found"
              : "Couldn't open report form"}
          </h1>
          <p
            className="mt-0 mb-4 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            {loadError || "We couldn't find that Dharampeth demo side lane."}
          </p>
          <Link
            to="/"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 text-base font-bold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>Back to side lanes</span>
          </Link>
        </section>
      )}

      {/* Confirmation view: Queued for review */}
      {loadState === "ready" && spot && submitted && (
        <section
          aria-labelledby="queued-heading"
          className="space-y-4"
        >
          <div
            className="rounded-2xl border p-6"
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

            <h1 id="queued-heading" className="mt-4 mb-2 text-2xl font-bold">
              Queued for review
            </h1>
            <p
              className="m-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Thanks for reporting a change for{" "}
              <strong style={{ color: "var(--color-text-primary)" }}>
                {spot.name}
              </strong>
              . Your report is queued for review, and the listing stays
              unchanged until it is reviewed.
            </p>
          </div>

          <div
            className="rounded-2xl border p-6"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-subtle)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
                <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>What happens next</span>
              </h2>
              <DemoDataBadge />
            </div>

            <p
              className="mt-3 mb-2 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              The team will review your report before updating the lane details.
            </p>

            <p className="m-0 text-base">
              Report:{" "}
              <strong>{submitted.report.type_label}</strong> · Review status:{" "}
              <strong>Pending</strong>
            </p>
          </div>

          <Link
            to={`/spot/${spot.id}`}
            className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-bold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Back to spot</span>
          </Link>
        </section>
      )}

      {/* Report submission form */}
      {loadState === "ready" && spot && !submitted && (
        <div className="space-y-4">
          {/* Spot summary header */}
          <section
            aria-label="Selected parking spot"
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="m-0 text-lg font-bold leading-snug">
                  {spot.name}
                </p>
                <p
                  className="mt-1 mb-0 text-sm font-medium"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  {spot.locality}, Nagpur pilot · Spot #{spot.id}
                </p>
              </div>
              <DemoDataBadge />
            </div>
          </section>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <h1 className="m-0 text-2xl font-bold">What should we update?</h1>
              <p
                className="mt-1 mb-0 text-base"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Choose one reason for your report.
              </p>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border p-4"
                style={
                  isRateLimited
                    ? {
                        backgroundColor: "var(--color-status-recent-bg)",
                        borderColor: "var(--color-demo-banner-border)",
                        color: "var(--color-status-recent-text)",
                      }
                    : {
                        backgroundColor: "var(--color-status-full-bg)",
                        borderColor: "var(--color-status-full-marker)",
                        color: "var(--color-status-full-text)",
                      }
                }
              >
                {isRateLimited ? (
                  <Clock
                    className="mt-0.5 h-6 w-6 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="mt-0.5 h-6 w-6 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p className="m-0 font-bold">
                    {isRateLimited
                      ? "Please wait before reporting again"
                      : "Could not send report"}
                  </p>
                  <p className="mt-1 mb-0 text-base">{submitError}</p>
                </div>
              </div>
            )}

            <fieldset
              className="m-0 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-card)",
              }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <legend
                  className="p-0 text-base font-bold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Report reason
                </legend>
                <DemoDataBadge />
              </div>

              <div className="space-y-2">
                {REPORT_OPTIONS.map((option) => {
                  const isSelected = selectedType === option.value;
                  return (
                    <label
                      key={option.value}
                      className="tap-target radio-option-card flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-base font-semibold"
                      style={
                        isSelected
                          ? {
                              backgroundColor: "var(--color-demo-banner-bg)",
                              borderColor: "var(--color-accent)",
                              color: "var(--color-text-primary)",
                            }
                          : {
                              backgroundColor: "var(--color-bg-surface)",
                              borderColor: "var(--color-border-subtle)",
                              color: "var(--color-text-primary)",
                            }
                      }
                    >
                      <input
                        type="radio"
                        name="reportType"
                        value={option.value}
                        checked={isSelected}
                        onChange={() => setSelectedType(option.value)}
                        className="h-5 w-5 shrink-0"
                        style={{ accentColor: "var(--color-header-bg)" }}
                      />
                      <span>{option.label}</span>
                    </label>
                  );
                })}
              </div>

              {selectedType === "add_tag" && (
                <div
                  className="mt-4 rounded-xl border p-4"
                  style={{
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-card)",
                  }}
                >
                  <label
                    htmlFor="report-tag-select"
                    className="mb-1.5 block text-base font-bold"
                  >
                    Which tag describes this lane?
                  </label>
                  <select
                    id="report-tag-select"
                    value={selectedTag}
                    onChange={(e) =>
                      setSelectedTag(e.target.value as SpotTagKey)
                    }
                    className="tap-target w-full rounded-xl border px-3 text-base font-semibold"
                    style={{
                      backgroundColor: "var(--color-bg-surface)",
                      borderColor: "var(--color-border-subtle)",
                      color: "var(--color-text-primary)",
                    }}
                  >
                    {TAG_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </fieldset>

            {/* Privacy reassurance — no personal info collected */}
            <p
              className="m-0 flex items-start gap-2 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              <ShieldCheck
                className="mt-1 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <span>
                No name or phone number needed. Only an anonymous device ID is
                used to prevent duplicate reports.
              </span>
            </p>

            <p
              className="m-0 text-base font-medium"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Your report will be reviewed before it changes the spot.
            </p>

            <button
              type="submit"
              disabled={isSubmitting}
              className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-bold disabled:opacity-60"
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
                  <span>Sending report...</span>
                </>
              ) : (
                <>
                  <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Send report</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
