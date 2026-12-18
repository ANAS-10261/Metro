# ParkEase Nagpur

> *"Don't crowd the main road. Discover the parking hidden just around the corner."*

A 3-hour hackathon prototype helping drivers near busy streets in **Dharampeth, Nagpur** discover nearby side-lane parking options and trust them (rules, source, freshness) before pulling off the main road.

## Project Structure

- `/backend` — Python FastAPI + SQLite API with CORS enabled (`main.py`, `database.py`, `seed.py`)
- `/frontend` — Vite + React + TypeScript + Tailwind CSS + Leaflet (OpenStreetMap) + Lucide icons + React Router

## Setup & One-Command Run

### Prerequisites
- Python 3.11+ (Windows CPython recommended)
- Node.js 20+ & npm

### First-Time Setup (if cloning fresh)

```powershell
# Backend virtual environment + packages
python -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\backend\.venv\Scripts\python.exe backend\seed.py

# Frontend packages
npm --prefix frontend install
```

### One-Command Run

**Backend (FastAPI on `http://127.0.0.1:8000`):**
```powershell
.\backend\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

**Frontend (Vite on `http://localhost:5173`):**
```powershell
npm --prefix frontend run dev
```

**Reset / Re-seed Demo Data (10 fictional Dharampeth spots + 3 sample pending reports):**
```powershell
.\backend\.venv\Scripts\python.exe backend\seed.py
```
*(The FastAPI server also auto-seeds `backend/parkease.db` on startup if tables are empty.)*

## Frontend Routes

| Route | Purpose |
| --- | --- |
| `/` | Home screen: Two-wheeler/Car selector, "Find parking near me" (with fallback to **Demo busy-street stop**), Top 3 **Best nearby side lanes**, search & filters (distance, vehicle, free/public lane), and Map/List toggle |
| `/spot/:id` | Spot details: walking-route mini-map, status badge (icon + text), stale-data warning (>3 days), rules, plain-language permission status, relative + absolute last-checked time, source, Google Maps walking directions, and "Report an update" |
| `/spot/:id/report` | Anonymous driver update form (5 large radio options, no name/phone, localStorage anonymous `device_id` wrapped in `try/catch`, 10-minute rate limit, "Queued for review" confirmation) |
| `/verify` | **How we verify**: explains team field checks, local contacts, human review of driver reports, and clearly states the app does not show live availability |
| `/impact` | **How we would measure impact**: 5 pilot metrics + a before/after example clearly labelled **"Simulated illustration, not measured results"** |
| `/admin` | **Demo admin** (protected by `X-Admin-Token`, default `demo-nagpur-admin`): 4 pilot stat cards, pending reports queue, recently reviewed history, and **Audit log** |
| `/admin/field-check` | **Field-check mode** (behind admin token): create or re-check a spot with on-site checklist, resized photo upload (<= 1 MB in `/uploads`), checker initials only; sets `source = "Field check by team"`, `last_checked_at = now`, `is_demo = false` |
| `/admin/qr` | **Printable QR lane signs** (behind admin token): print-ready sheet of QR codes linking to every Dharampeth lane |
| `/admin/demand` | **Unmet demand map** (behind admin token): Leaflet heat circles + top unmet searches table from anonymous 3-decimal rounded search logs |
| `/partner/:token` | **Partner mode** (QR-linkable token per spot, e.g. `/partner/partner-lane-1`): local contact check-in (`Still accurate` sets source `"Local contact"`; `Something changed` sends a report to team review) |

## API List

| Method & Endpoint | Description |
| --- | --- |
| `GET /` | Hello-world metadata (`demo_data: true`) |
| `GET /health` | Health check (`{"status": "ok", "service": "parkease-nagpur-backend", "demo_data": true}`) |
| `GET /api/spots` | Lists side lanes sorted by walking distance. Optional query params: `q`, `vehicle` (`2W` \| `4W`), `max_distance` (metres), `lat`, `lng`, `free_only`, `public_lane`. |
| `GET /api/spots/{id}` | Full details for a single spot with walking distance/time from `lat`/`lng` (`404` if not found). |
| `GET /api/recommendations` | Top 3 recommended side lanes for `lat`, `lng`, and `vehicle` (`2W` \| `4W`), each with a plain-language one-line `why_recommended`. |
| `POST /api/reports` | Submits an anonymous report (`spot_id`, `type`, `device_id`) with `review_status = "pending"`. Rate-limited to 1 report per `device_id` per `spot_id` per 10 minutes (`HTTP 429`). Never mutates spot status automatically. |
| `GET /api/admin/reports` | Lists driver reports joined with spot info (pending first). Optional `review_status` filter. |
| `PATCH /api/admin/reports/{id}` | Reviews a pending report (`{"action": "approve" \| "reject"}`). Approving `"full"` sets `reported_full` + refreshes `last_checked_at`; approving `"open"` sets `reported_open` + refreshes `last_checked_at`; approving other types marks reviewed and sets `needs_manual_check = 1`. |
| `GET /api/admin/stats` | Returns `total_spots`, `total_estimated_capacity`, `pending_reports`, `stale_spots_over_3_days`, and `manual_check_flagged_spots`. |
| `GET /api/landmarks` | Returns the demo Dharampeth destination landmarks used to rank side lanes by walking distance. |
| `POST /api/confirmations` | Records an anonymous driver confirmation (`spot_id`, `kind`: `still_accurate` \| `changed`, `device_id`). Rate-limited to 1 per device per spot per 10 minutes (`HTTP 429`). Updates confidence without auto-changing spot status. |
| `POST /api/outcomes` | Records an anonymous post-directions parking outcome (`spot_id`, `outcome`: `parked` \| `lane_full` \| `not_found`, `device_id`). |
| `GET /api/reports/mine` | Lists reports submitted from a given anonymous `device_id` (`In review`, `Reviewed`, `Not accepted`). |
| `POST /api/suggestions` | Submits an anonymous new side-lane suggestion (goes to review, never published automatically). |
| `POST /api/admin/field-check` | *(Admin token)* Multipart create/re-check with checklist, photo upload (<= 1 MB resized JPEG in `/uploads`), checker initials only; sets `is_demo = false` and logs audit entry. |
| `GET /api/spots/{id}/qr.png` | Generates PNG QR code linking directly to `/spot/{id}`. |
| `GET /api/export/spots.csv` | Privacy-safe open-data CSV export (excludes `device_id`, `checker_initials`, and all personal data). |
| `GET /api/export/spots.geojson` | Privacy-safe GeoJSON FeatureCollection export (excludes `device_id`, `checker_initials`, and all personal data). |
| `GET /api/admin/demand` | *(Admin token)* Returns heatmap points (3-decimal rounded coordinates) and top unmet searches (`result_count <= 2`). |
| `GET /api/admin/audit-log` | *(Admin token)* Returns admin approval, rejection, and field-check edit history. |
| `POST /api/search/parse` | Parses free-text English/Marathi/Hindi search queries into strict Pydantic filter JSON via backend-only LLM (`GEMINI_API_KEY` or `OPENAI_API_KEY` env var) with automatic keyword fallback. |
| `GET/POST/DELETE /api/admin/notices` | *(Admin token)* Manage time-windowed notice banners shown on affected lanes. |
| `GET/POST /api/partner/{token}` | Local-contact partner check-in (`still_accurate` updates source to `"Local contact"`; `changed` queues a pending report) + `/api/partner/{token}/qr.png`. |
| `GET/PATCH /api/admin/suggestions` | *(Admin token)* Review lane suggestions; approving awards the anonymous device's private **Lane Scout** badge on `/my-reports`. |
| `POST /api/metrics/direction-tap` & `GET /api/metrics/relief-today` | Anonymous daily counter of taps on "Open walking directions", shown only on `/impact` as *"Directions opened today (taps, not confirmed parkings)"*. |

## Recommendation Scoring Formula (`GET /api/recommendations`)

1. **Exclusions**:
   - Spots with `permission_status = "restricted"` are excluded.
   - Spots whose `allowed_vehicles` does not allow the selected vehicle (`2W` or `4W`) are excluded.
2. **Base weighted score**:
   ```text
   base_score = 0.35 * distance_score
              + 0.25 * permission_score
              + 0.20 * vehicle_fit
              + 0.20 * freshness_score
   ```
   - `distance_score`: `1 / (1 + walking_distance_m / 300)` — stays in `(0, 1]` and smoothly ranks closer lanes higher even if browser geolocation is outside Dharampeth.
   - `permission_score`: `public_no_permit = 1.0`, `private_permission_unconfirmed = 0.4`.
   - `vehicle_fit`: `1.0` for an exact bay (`2W` or `4W`), `0.85` for a shared `2W/4W` lane.
   - `freshness_score`: exponential decay with a 2-day (48-hour) half-life: `0.5 ^ (age_hours / 48)`.
3. **Full-status and time-restriction ranking penalties**:
   - Spots with `status = "reported_full"` are **not hidden**, but their score is multiplied by `0.45` so they rank below open/unconfirmed alternatives.
   - Spots whose time-aware rule state is `restricted_now` (from `spot_rule`, evaluated in Nagpur IST) are multiplied by `0.40` so they rank lower without disappearing.
4. **Output**: Sorted by score descending (tie-broken by shorter walking distance), returning the top 3 spots.

## Confidence Formula (`driver_logic.py`)

Each spot receives a decayed confidence label computed from its last field check, recent driver confirmations (`confirmation` table), and non-rejected recent reports (`report` table) over the last 14 days:

```text
w(age_hours) = 0.5 ^ (age_hours / 48)   # exponential decay, 2-day (48-hour) half-life

positive = w(age of last_checked_at)
         + sum( w(age) for each 'still_accurate' confirmation )
         + 0.5 * sum( w(age) for each 'open' or 'full' report )

negative = sum( w(age) for each 'changed' confirmation )
         + sum( w(age) for each 'access_blocked' / 'rule_changed' / 'details_incorrect' report )

confidence_score = positive - negative
```

- If at least 1 distinct anonymous `device_id` confirmed `still_accurate` today (Nagpur IST date) **and** `confidence_score >= 0.5`: **`Confirmed by N drivers today`**
- Else if `confidence_score >= 0.5`: **`Checked today`** / **`Checked 1 day ago`** / **`Checked N days ago`** (using the latest of `last_checked_at` and `still_accurate` confirmations)
- Else (`confidence_score < 0.5`): **`Needs re-check`**

### Running Backend Tests

```powershell
.\backend\.venv\Scripts\python.exe -m pytest backend\tests -q
```

## Replacing Demo Spots With Real Field-Checked Data

Every seeded record currently has `is_demo = 1` (`true`), which displays the yellow **Demo data** badge on cards and detail pages. To transition to real field-checked Dharampeth lanes:

1. **Conduct a field survey** of each side lane and record:
   - Exact GPS coordinates (`lat`, `lng`) and clear landmark-based `name`
   - Observed `permission_status` (`public_no_permit`, `private_permission_unconfirmed`, or `restricted`) — never claim official legal verification unless backed by municipal orders
   - `allowed_vehicles` (`2W`, `4W`, or `2W/4W`) and approximate `capacity_estimate`
   - Observed `rules` and `price_text`, setting `price_verified = 1` **only** if pricing/free status is directly confirmed (otherwise set `price_verified = 0`, which displays `"Not confirmed"`)
   - `source` (e.g., `"Field check by team — 18 Dec"`) and UTC ISO `last_checked_at`
2. **Set `is_demo = 0` (`false`)** when inserting real spots into `parking_spot` (or replace the entries in `backend/seed.py` with real field-checked records where `"is_demo": 0`), and remove demo seed reports from `report`.
   ```sql
   UPDATE parking_spot
   SET is_demo = 0,
       source = 'Field check by team',
       last_checked_at = '2026-12-19T10:00:00Z'
   WHERE id = 1;
   ```
3. Once all spots have `is_demo = 0`, update or remove the global `<DemoDataBanner />` in `frontend/src/App.tsx` (individual spot cards and detail pages already hide their `"Demo data"` badge automatically when `is_demo` is `false`).

## Honesty Rules & Figma Mockup Adjustments

Where the Figma reference mockup conflicted with the written honesty rules, content rules won while preserving the mockup's visual system (forest green header, warm cream background, Nagpur orange CTA, yellow "Demo data" badge, dark navy text):

1. **App name**: Updated mockup's `"Lane Spot"` to **ParkEase Nagpur**.
2. **No "verified" price or legality claims**: Replaced mockup's `"Free (verified)"` with `"Free"` (only when `price_verified` is true) or `"Not confirmed"`.
3. **No live-availability claims**: Only allowed status labels (`Reported open`, `Recently checked`, `Reported full`, `Status unconfirmed`) are used, and `/verify` explicitly states that ParkEase Nagpur does not show live availability.
4. **Simulated numbers labelled**: The `/impact` page's before/after example is explicitly labelled **"Simulated illustration, not measured results"** with `"Simulated"` next to every illustrative figure.
5. **Anonymous reporting only**: Driver reports collect no name or phone number — only a random anonymous `device_id` stored in `localStorage` (wrapped in `try/catch`).

## Assumptions Made

- **Windows CPython virtual environment**: Created `backend/.venv` using standard Windows Python (`C:\ProgramData\anaconda3\python.exe`) so FastAPI/Pydantic install from prebuilt `win_amd64` wheels cleanly.
- **Fixed Dharampeth anchor point**: `"Demo busy-street stop"` is fixed at `(21.1422, 79.0626)` on Dharampeth's main road (West High Court Road area). Browser geolocation overrides this when granted and falls back with a clear notice when denied/unavailable.
- **Walking distance & time**: Estimated via Haversine distance × `1.25` street-grid detour factor, and `75 m/min` walking pace (minimum `1 min`).
- **Accessibility & CSS architecture**: Semantic HTML5 elements, 8px spacing grid, CSS custom properties for all colors (`frontend/src/index.css`), 17px+ body text, 48px+ minimum tap targets, visible `:focus-visible` outlines, `prefers-reduced-motion` support, and shape + icon + colour markers on Leaflet maps.
- **Plain English UI**: Used consistent plain English across screens for hackathon speed; Marathi subtitles (shown in the mockup) can be added as a localized layer later.

## Future Scope (NOT Implemented)

The following capabilities are **out of scope for this 3-hour prototype and are not implemented**:

- **Municipal data integration**: Official Nagpur Municipal Corporation (NMC) & Nagpur Traffic Police parking zone feeds and no-parking corridor shapefiles.
- **Ground/IoT parking sensors**: Real-time bay occupancy sensors or camera-based count feeds.
- **QR code verification at side lanes**: Physical QR signs posted at partnered side lanes allowing one-tap check-in and rapid status checks.
- **Digital payments & UPI ticketing**: Cashless fee collection or hourly pass booking for paid lots.
- **Predictive availability**: Time-of-day / day-of-week historical occupancy forecasting using accumulated community reports.
