import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Save,
  X,
} from "lucide-react";
import {
  AdminAuthError,
  API_BASE_URL,
  fetchSpots,
  submitFieldCheck,
} from "../lib/api";
import {
  DEMO_BUSY_STREET_STOP,
  type AllowedVehicles,
  type FieldCheckResponse,
  type ParkingSpot,
  type PermissionStatus,
  type SpotStatus,
} from "../types/spot";
import { AdminTokenGate } from "../components/AdminTokenGate";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { useAdminToken } from "../context/AdminTokenContext";
import { useFeedback } from "../context/FeedbackContext";

const MAX_PHOTO_BYTES = 1_048_576;

function FieldCheckContent({ adminToken }: { adminToken: string }) {
  const { clearToken } = useAdminToken();
  const { showToast } = useFeedback();

  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [mode, setMode] = useState<"recheck" | "create">("recheck");
  const [selectedSpotId, setSelectedSpotId] = useState<string>("");

  const [name, setName] = useState("");
  const [lat, setLat] = useState(String(DEMO_BUSY_STREET_STOP.lat));
  const [lng, setLng] = useState(String(DEMO_BUSY_STREET_STOP.lng));
  const [locality, setLocality] = useState("Dharampeth");
  const [permissionStatus, setPermissionStatus] =
    useState<PermissionStatus>("public_no_permit");
  const [allowedVehicles, setAllowedVehicles] =
    useState<AllowedVehicles>("2W/4W");
  const [capacityEstimate, setCapacityEstimate] = useState("6");
  const [rules, setRules] = useState("");
  const [priceText, setPriceText] = useState("Free");
  const [priceConfirmed, setPriceConfirmed] = useState(false);
  const [spotStatus, setSpotStatus] = useState<SpotStatus>("reported_open");

  // Field-check checklist
  const [accessConfirmed, setAccessConfirmed] = useState(false);
  const [rulesReadOnSite, setRulesReadOnSite] = useState(false);
  const [checkerInitials, setCheckerInitials] = useState("");
  const [maxStayMinutes, setMaxStayMinutes] = useState("");
  const [entryHint, setEntryHint] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [entryPhotoFile, setEntryPhotoFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savedResult, setSavedResult] = useState<FieldCheckResponse | null>(
    null
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchSpots(
      { q: "", vehicle: "", maxDistance: "", rules: "all" },
      DEMO_BUSY_STREET_STOP,
      controller.signal
    )
      .then((res) => {
        setSpots(res.spots);
        if (res.spots.length > 0 && !selectedSpotId) {
          prefillFromSpot(res.spots[0]);
        }
      })
      .catch(() => {
        // Ignore initial list error
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function prefillFromSpot(spot: ParkingSpot) {
    setSelectedSpotId(String(spot.id));
    setName(spot.name);
    setLat(String(spot.lat));
    setLng(String(spot.lng));
    setLocality(spot.locality);
    setPermissionStatus(spot.permission_status);
    setAllowedVehicles(spot.allowed_vehicles);
    setCapacityEstimate(String(spot.capacity_estimate));
    setRules(spot.rules);
    setPriceText(spot.price_verified ? spot.price_text : "");
    setPriceConfirmed(spot.price_verified);
    setSpotStatus(spot.status);
    setAccessConfirmed(Boolean(spot.access_confirmed));
    setRulesReadOnSite(Boolean(spot.rules_read_on_site));
    setMaxStayMinutes(
      spot.max_stay_minutes ? String(spot.max_stay_minutes) : ""
    );
    setEntryHint(spot.entry_hint ?? "");
  }

  function handleModeChange(next: "recheck" | "create") {
    setMode(next);
    setSavedResult(null);
    setError("");
    if (next === "create") {
      setSelectedSpotId("");
      setName("");
      setLat(String(DEMO_BUSY_STREET_STOP.lat));
      setLng(String(DEMO_BUSY_STREET_STOP.lng));
      setLocality("Dharampeth");
      setPermissionStatus("public_no_permit");
      setAllowedVehicles("2W/4W");
      setCapacityEstimate("5");
      setRules("");
      setPriceText("");
      setPriceConfirmed(false);
      setSpotStatus("reported_open");
      setAccessConfirmed(false);
      setRulesReadOnSite(false);
    } else if (spots.length > 0) {
      prefillFromSpot(spots[0]);
    }
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      setError("Photo must be 1 MB or smaller.");
      return;
    }
    setError("");
    setPhotoFile(file);
    try {
      setPhotoPreview(URL.createObjectURL(file));
    } catch {
      setPhotoPreview(null);
    }
  }

  function clearPhoto() {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSavedResult(null);

    const initials = checkerInitials.trim().toUpperCase();
    if (!/^[A-Z]{1,4}$/.test(initials)) {
      setError("Enter checker initials only (1–4 letters, no full names).");
      return;
    }

    const formData = new FormData();
    if (mode === "recheck" && selectedSpotId) {
      formData.set("spot_id", selectedSpotId);
    }
    formData.set("name", name.trim());
    formData.set("lat", lat.trim());
    formData.set("lng", lng.trim());
    formData.set("locality", locality.trim() || "Dharampeth");
    formData.set("permission_status", permissionStatus);
    formData.set("allowed_vehicles", allowedVehicles);
    formData.set("capacity_estimate", capacityEstimate);
    formData.set("rules", rules.trim());
    formData.set("price_text", priceConfirmed ? priceText.trim() || "Free" : "Not confirmed");
    formData.set("price_verified", String(priceConfirmed));
    formData.set("spot_status", spotStatus);
    formData.set("access_confirmed", String(accessConfirmed));
    formData.set("rules_read_on_site", String(rulesReadOnSite));
    formData.set("checker_initials", initials);
    if (maxStayMinutes.trim()) {
      formData.set("max_stay_minutes", maxStayMinutes.trim());
    }
    if (entryHint.trim()) {
      formData.set("entry_hint", entryHint.trim());
    }
    if (photoFile) {
      formData.set("photo", photoFile);
    }
    if (entryPhotoFile) {
      formData.set("entry_photo", entryPhotoFile);
    }

    setSubmitting(true);
    try {
      const result = await submitFieldCheck(adminToken, formData);
      setSavedResult(result);
      clearPhoto();
      showToast({
        variant: "success",
        title: "Field check saved",
        message: "Source set to Field check by team and Demo flag cleared.",
      });
      // Refresh spots dropdown
      const updated = await fetchSpots(
        { q: "", vehicle: "", maxDistance: "", rules: "all" },
        DEMO_BUSY_STREET_STOP
      );
      setSpots(updated.spots);
    } catch (err: unknown) {
      if (err instanceof AdminAuthError) {
        clearToken();
        return;
      }
      setError(err instanceof Error ? err.message : "Could not save field check.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <ClipboardCheck
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>Field-check mode</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Saving sets source to <strong>Field check by team</strong>, updates
            last checked to now, and sets <code>is_demo = false</code> for that
            spot.
          </p>
        </div>
        <DemoDataBadge />
      </header>

      {/* Mode toggle */}
      <div
        role="group"
        aria-label="Field-check mode"
        className="mb-5 grid grid-cols-2 gap-2 rounded-2xl p-1"
        style={{ backgroundColor: "var(--color-bg-surface-muted)" }}
      >
        <button
          type="button"
          aria-pressed={mode === "recheck"}
          onClick={() => handleModeChange("recheck")}
          className="tap-target rounded-xl px-4 text-base font-bold"
          style={
            mode === "recheck"
              ? {
                  backgroundColor: "var(--color-header-bg)",
                  color: "var(--color-header-text)",
                }
              : {
                  backgroundColor: "transparent",
                  color: "var(--color-text-primary)",
                }
          }
        >
          Re-check existing spot
        </button>
        <button
          type="button"
          aria-pressed={mode === "create"}
          onClick={() => handleModeChange("create")}
          className="tap-target rounded-xl px-4 text-base font-bold"
          style={
            mode === "create"
              ? {
                  backgroundColor: "var(--color-header-bg)",
                  color: "var(--color-header-text)",
                }
              : {
                  backgroundColor: "transparent",
                  color: "var(--color-text-primary)",
                }
          }
        >
          Create new spot
        </button>
      </div>

      {savedResult && (
        <div
          role="status"
          className="mb-5 space-y-2 rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--color-status-open-bg)",
            borderColor: "var(--color-status-open-marker)",
            color: "var(--color-status-open-text)",
          }}
        >
          <p className="m-0 flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{savedResult.message}</span>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={`/spot/${savedResult.spot_id}`}
              className="font-bold underline"
              style={{ color: "var(--color-status-open-text)" }}
            >
              View updated spot #{savedResult.spot_id}
            </Link>
            {savedResult.photo_url && (
              <a
                href={`${API_BASE_URL}${savedResult.photo_url}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline"
                style={{ color: "var(--color-status-open-text)" }}
              >
                View resized photo
              </a>
            )}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2 rounded-2xl border p-4 font-bold"
          style={{
            backgroundColor: "var(--color-status-full-bg)",
            borderColor: "var(--color-status-full-marker)",
            color: "var(--color-status-full-text)",
          }}
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-3xl border p-5 sm:p-6"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        {mode === "recheck" && (
          <div>
            <label
              htmlFor="fc-spot-select"
              className="mb-1 block text-base font-bold"
            >
              Select spot to re-check
            </label>
            <select
              id="fc-spot-select"
              value={selectedSpotId}
              onChange={(e) => {
                const found = spots.find((s) => String(s.id) === e.target.value);
                if (found) prefillFromSpot(found);
              }}
              className="tap-target w-full rounded-xl border px-3 text-base font-medium"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              {spots.map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.id} · {s.name} {s.is_demo ? "(Demo)" : "(Field-checked)"}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="fc-name" className="mb-1 block text-base font-bold">
              Lane name / landmark *
            </label>
            <input
              id="fc-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="tap-target w-full rounded-xl border px-4 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>

          <div>
            <label htmlFor="fc-lat" className="mb-1 block text-sm font-bold">
              Latitude *
            </label>
            <input
              id="fc-lat"
              type="number"
              step="0.0001"
              required
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className="tap-target w-full rounded-xl border px-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>

          <div>
            <label htmlFor="fc-lng" className="mb-1 block text-sm font-bold">
              Longitude *
            </label>
            <input
              id="fc-lng"
              type="number"
              step="0.0001"
              required
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              className="tap-target w-full rounded-xl border px-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>

          <div>
            <label htmlFor="fc-perm" className="mb-1 block text-sm font-bold">
              Permission status
            </label>
            <select
              id="fc-perm"
              value={permissionStatus}
              onChange={(e) =>
                setPermissionStatus(e.target.value as PermissionStatus)
              }
              className="tap-target w-full rounded-xl border px-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <option value="public_no_permit">Public lane (no permit)</option>
              <option value="private_permission_unconfirmed">
                Private (permission unconfirmed)
              </option>
              <option value="restricted">Restricted</option>
            </select>
          </div>

          <div>
            <label htmlFor="fc-veh" className="mb-1 block text-sm font-bold">
              Allowed vehicles
            </label>
            <select
              id="fc-veh"
              value={allowedVehicles}
              onChange={(e) =>
                setAllowedVehicles(e.target.value as AllowedVehicles)
              }
              className="tap-target w-full rounded-xl border px-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <option value="2W">2-wheelers (2W)</option>
              <option value="4W">Cars (4W)</option>
              <option value="2W/4W">Both 2W &amp; 4W</option>
            </select>
          </div>

          <div>
            <label htmlFor="fc-cap" className="mb-1 block text-sm font-bold">
              Capacity estimate (spaces) *
            </label>
            <input
              id="fc-cap"
              type="number"
              min="1"
              max="500"
              required
              value={capacityEstimate}
              onChange={(e) => setCapacityEstimate(e.target.value)}
              className="tap-target w-full rounded-xl border px-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>

          <div>
            <label htmlFor="fc-status" className="mb-1 block text-sm font-bold">
              Observed status
            </label>
            <select
              id="fc-status"
              value={spotStatus}
              onChange={(e) => setSpotStatus(e.target.value as SpotStatus)}
              className="tap-target w-full rounded-xl border px-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <option value="reported_open">Reported open</option>
              <option value="reported_full">Reported full</option>
              <option value="unconfirmed">Status unconfirmed</option>
            </select>
          </div>
        </div>

        {/* Rules */}
        <div>
          <label htmlFor="fc-rules" className="mb-1 block text-base font-bold">
            Rules &amp; signs observed on site *
          </label>
          <textarea
            id="fc-rules"
            rows={3}
            required
            value={rules}
            onChange={(e) => setRules(e.target.value)}
            className="w-full rounded-xl border p-3 text-base"
            style={{
              backgroundColor: "var(--color-bg-page)",
              borderColor: "var(--color-border-subtle)",
              color: "var(--color-text-primary)",
            }}
          />
        </div>

        {/* Entry guide & max stay limit (photos only from field-check mode) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="fc-max-stay"
              className="mb-1 block text-sm font-bold"
            >
              Posted stay limit (minutes, optional)
            </label>
            <input
              id="fc-max-stay"
              type="number"
              min="15"
              max="720"
              value={maxStayMinutes}
              onChange={(e) => setMaxStayMinutes(e.target.value)}
              placeholder="Leave blank if none"
              className="tap-target w-full rounded-xl border px-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>

          <div>
            <label
              htmlFor="fc-entry-photo"
              className="mb-1 block text-sm font-bold"
            >
              Lane entry photo (max 1 MB, field-check only)
            </label>
            <input
              id="fc-entry-photo"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > MAX_PHOTO_BYTES) {
                  setError("Entry photo must be 1 MB or smaller.");
                  return;
                }
                setEntryPhotoFile(file);
              }}
              className="tap-target w-full rounded-xl border px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="fc-entry-hint"
              className="mb-1 block text-base font-bold"
            >
              Lane entry hint (turn-in guidance for drivers)
            </label>
            <input
              id="fc-entry-hint"
              type="text"
              value={entryHint}
              onChange={(e) => setEntryHint(e.target.value)}
              placeholder="e.g., Turn left right after corner bakery; park along left wall"
              className="tap-target w-full rounded-xl border px-4 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>
        </div>

        {/* Checklist */}
        <fieldset
          className="m-0 space-y-3 rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--color-bg-page)",
            borderColor: "var(--color-border-subtle)",
          }}
        >
          <legend className="px-1 text-base font-extrabold">
            On-site field checklist
          </legend>

          <label className="tap-target flex cursor-pointer items-center gap-3 text-base font-semibold">
            <input
              type="checkbox"
              checked={accessConfirmed}
              onChange={(e) => setAccessConfirmed(e.target.checked)}
              className="h-5 w-5 shrink-0"
              style={{ accentColor: "var(--color-header-bg)" }}
            />
            <span>Access confirmed in person (clear entry/exit)</span>
          </label>

          <label className="tap-target flex cursor-pointer items-center gap-3 text-base font-semibold">
            <input
              type="checkbox"
              checked={rulesReadOnSite}
              onChange={(e) => setRulesReadOnSite(e.target.checked)}
              className="h-5 w-5 shrink-0"
              style={{ accentColor: "var(--color-header-bg)" }}
            />
            <span>Local signs and rules read on site</span>
          </label>

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 sm:items-end">
            <div>
              <label htmlFor="fc-price" className="mb-1 block text-sm font-bold">
                Price (if known)
              </label>
              <input
                id="fc-price"
                type="text"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder="e.g., Free or ₹10/hr"
                className="tap-target w-full rounded-xl border px-3 text-base"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              />
            </div>

            <label className="tap-target flex cursor-pointer items-center gap-2 text-base font-semibold">
              <input
                type="checkbox"
                checked={priceConfirmed}
                onChange={(e) => setPriceConfirmed(e.target.checked)}
                className="h-5 w-5 shrink-0"
                style={{ accentColor: "var(--color-header-bg)" }}
              />
              <span>Price confirmed on site</span>
            </label>
          </div>
        </fieldset>

        {/* Photo upload + Checker initials */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="fc-initials"
              className="mb-1 block text-base font-bold"
            >
              Checker initials (not full name) *
            </label>
            <input
              id="fc-initials"
              type="text"
              required
              maxLength={4}
              value={checkerInitials}
              onChange={(e) =>
                setCheckerInitials(e.target.value.replace(/[^A-Za-z]/g, "").toUpperCase())
              }
              placeholder="e.g. AK"
              className="tap-target w-full rounded-xl border px-4 text-base font-bold uppercase"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
            <p
              className="mt-1 mb-0 text-xs"
              style={{ color: "var(--color-text-secondary)" }}
            >
              1–4 letters only; stored for internal audit, excluded from open
              data exports.
            </p>
          </div>

          <div>
            <span className="mb-1 block text-base font-bold">
              Site photo (max 1 MB, auto-resized)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="fc-photo"
                className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{photoFile ? "Change photo" : "Upload photo"}</span>
              </label>
              <input
                id="fc-photo"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />
              {photoFile && (
                <button
                  type="button"
                  onClick={clearPhoto}
                  className="tap-target inline-flex items-center gap-1 rounded-xl border px-3 text-sm font-bold"
                  style={{
                    backgroundColor: "var(--color-bg-surface)",
                    borderColor: "var(--color-border-subtle)",
                  }}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Field-check upload preview"
                className="mt-2 max-h-36 rounded-xl border object-cover"
                style={{ borderColor: "var(--color-border-subtle)" }}
              />
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-extrabold disabled:opacity-60"
          style={{
            backgroundColor: "var(--color-accent)",
            color: "var(--color-accent-text)",
          }}
        >
          {submitting ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <span>Save field check &amp; mark non-demo</span>
        </button>
      </form>
    </main>
  );
}

export function FieldCheckPage() {
  return (
    <AdminTokenGate>
      {(token) => <FieldCheckContent adminToken={token} />}
    </AdminTokenGate>
  );
}
