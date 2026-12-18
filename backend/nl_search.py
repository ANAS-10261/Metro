"""
Natural-language search parser for ParkEase Nagpur.
Supports English, Marathi, and Hindi queries.

- Calls an LLM from the backend ONLY when GEMINI_API_KEY or OPENAI_API_KEY is set
  in environment variables (never exposed to the frontend).
- Strict JSON output validated with Pydantic.
- Automatically falls back to deterministic multilingual keyword parsing if no key
  is configured or if the LLM call / validation fails.
"""

from __future__ import annotations

import json
import os
import re
from typing import Any, Literal
import urllib.error
import urllib.request

from pydantic import BaseModel, Field, ValidationError


class ParsedSearchFilters(BaseModel):
    vehicle: Literal["2W", "4W"] | None = None
    max_distance: int | None = Field(default=None, ge=50, le=5000)
    price: Literal["free", "any"] = "any"
    stay_minutes: int | None = Field(default=None, ge=15, le=720)
    arrival_time: str | None = None  # HH:MM (24h local IST)
    landmark: str | None = None  # Landmark ID from DEMO_LANDMARKS


VALID_LANDMARK_IDS = {
    "main-road-stop",
    "market-square",
    "park-gate",
    "community-hall",
    "clinic-row",
}

LANDMARK_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("market-square", ("market", "bazaar", "bazar", "बाजार", "मार्केट")),
    ("park-gate", ("park", "garden", "उद्यान", "गार्डन", "बाग")),
    ("community-hall", ("hall", "community", "समाज", "भवन", "हॉल")),
    ("clinic-row", ("clinic", "hospital", "doctor", "pharmacy", "दवाखाना", "क्लिनिक", "अस्पताल")),
    ("main-road-stop", ("dharampeth", "chowk", "main road", "whc", "धरमपेठ", "चौक", "मुख्य")),
]

TWO_WHEELER_WORDS = (
    "2w",
    "two wheeler",
    "two-wheeler",
    "bike",
    "scooter",
    "scooty",
    "activa",
    "motorcycle",
    "दुचाकी",
    "बाइक",
    "बाइकसाठी",
    "स्कूटर",
    "दोपहिया",
)

FOUR_WHEELER_WORDS = (
    "4w",
    "four wheeler",
    "four-wheeler",
    "car",
    "suv",
    "sedan",
    "गाडी",
    "कार",
    "चारचाकी",
    "गाड़ी",
)

FREE_WORDS = (
    "free",
    "no charge",
    "zero fee",
    "फ्री",
    "मोफत",
    "मुफ्त",
    "निशुल्क",
    "बिना शुल्क",
)


def _normalize_stay_bucket(minutes: int) -> int:
    if minutes <= 45:
        return 30
    if minutes <= 90:
        return 60
    if minutes <= 180:
        return 120
    return 240


def _extract_arrival_time(text: str) -> str | None:
    lower = text.lower()

    # 12-hour format like "6 pm", "11:30 am", "5.30pm"
    m12 = re.search(r"\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b", lower)
    if m12:
        hour = int(m12.group(1))
        minute = int(m12.group(2) or "0")
        meridiem = m12.group(3)
        if 1 <= hour <= 12 and 0 <= minute <= 59:
            if meridiem == "pm" and hour != 12:
                hour += 12
            elif meridiem == "am" and hour == 12:
                hour = 0
            return f"{hour:02d}:{minute:02d}"

    # 24-hour format like "18:30" or "09:00"
    m24 = re.search(r"\b([01]?\d|2[0-3]):([0-5]\d)\b", lower)
    if m24:
        return f"{int(m24.group(1)):02d}:{int(m24.group(2)):02d}"

    # Marathi/Hindi evening/morning cues + hour number
    m_ind = re.search(
        r"(सकाळी|सुबह|दुपारी|दोपहर|संध्याकाळी|शाम|रात्री|रात)\s*(\d{1,2})",
        text,
    )
    if m_ind:
        period = m_ind.group(1)
        hour = int(m_ind.group(2))
        if 1 <= hour <= 12:
            if period in ("दुपारी", "दोपहर", "संध्याकाळी", "शाम", "रात्री", "रात") and hour < 12:
                hour += 12
            return f"{hour:02d}:00"

    return None


def keyword_parse_query(query: str) -> ParsedSearchFilters:
    """Deterministic multilingual (English / Marathi / Hindi) keyword fallback parser."""
    text = (query or "").strip()
    lower = text.lower()

    # Vehicle
    vehicle: Literal["2W", "4W"] | None = None
    if any(w in lower or w in text for w in TWO_WHEELER_WORDS):
        vehicle = "2W"
    elif any(w in lower or w in text for w in FOUR_WHEELER_WORDS):
        vehicle = "4W"

    # Price
    price: Literal["free", "any"] = (
        "free" if any(w in lower or w in text for w in FREE_WORDS) else "any"
    )

    # Distance (e.g., "200m", "350 metres", "within 500 m", "जवळ")
    max_distance: int | None = None
    m_dist = re.search(r"\b(\d{2,4})\s*(?:m|meter|meters|metre|metres|मी|मीटर)\b", lower)
    if m_dist:
        val = int(m_dist.group(1))
        if 50 <= val <= 5000:
            max_distance = val
    elif any(w in lower or w in text for w in ("very close", "nearby", "walkable", "जवळ", "पास")):
        max_distance = 250

    # Stay length
    stay_minutes: int | None = None
    m_min = re.search(r"\b(\d{1,3})\s*(?:min|mins|minute|minutes|मिनिट|मिनट)\b", lower)
    m_hr = re.search(
        r"\b(\d{1,2})\s*(?:\+?\s*)?(?:h|hr|hrs|hour|hours|तास|घंटा|घंटे)\b", lower
    )
    if any(w in lower or w in text for w in ("half hour", "half an hour", "अर्धा तास", "आधा घंटा")):
        stay_minutes = 30
    elif m_hr:
        stay_minutes = _normalize_stay_bucket(int(m_hr.group(1)) * 60)
    elif m_min:
        stay_minutes = _normalize_stay_bucket(int(m_min.group(1)))

    # Arrival time
    arrival_time = _extract_arrival_time(text)

    # Landmark (use word boundaries for ASCII words like 'park' so 'parking' never matches)
    landmark: str | None = None
    for lm_id, keywords in LANDMARK_KEYWORDS:
        matched = False
        for k in keywords:
            if k.isascii():
                if re.search(r"\b" + re.escape(k) + r"\b", lower):
                    matched = True
                    break
            elif k in text:
                matched = True
                break
        if matched:
            landmark = lm_id
            break

    return ParsedSearchFilters(
        vehicle=vehicle,
        max_distance=max_distance,
        price=price,
        stay_minutes=stay_minutes,
        arrival_time=arrival_time,
        landmark=landmark,
    )


def _call_llm_parse(query: str) -> ParsedSearchFilters | None:
    """
    Backend-only LLM call (reads GEMINI_API_KEY or OPENAI_API_KEY from env).
    Returns validated ParsedSearchFilters or None on missing key / any error.
    """
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if not gemini_key and not openai_key:
        return None

    system_prompt = (
        "Extract Dharampeth Nagpur parking search filters as strict JSON with keys: "
        'vehicle ("2W" | "4W" | null), max_distance (int metres 50-5000 or null), '
        'price ("free" | "any"), stay_minutes (30 | 60 | 120 | 240 | null), '
        'arrival_time ("HH:MM" 24h IST or null), landmark '
        '("main-road-stop" | "market-square" | "park-gate" | "community-hall" | "clinic-row" | null). '
        "Return ONLY valid JSON."
    )

    try:
        if gemini_key:
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"gemini-2.0-flash:generateContent?key={gemini_key}"
            )
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": f"{system_prompt}\nUser query: {query}"}
                        ]
                    }
                ],
                "generationConfig": {
                    "responseMimeType": "application/json",
                    "temperature": 0,
                },
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=6) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            raw_text = body["candidates"][0]["content"]["parts"][0]["text"]
        else:
            url = "https://api.openai.com/v1/chat/completions"
            payload = {
                "model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini"),
                "temperature": 0,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": query},
                ],
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {openai_key}",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=6) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            raw_text = body["choices"][0]["message"]["content"]

        parsed_obj = json.loads(raw_text)
        validated = ParsedSearchFilters.model_validate(parsed_obj)
        if validated.landmark and validated.landmark not in VALID_LANDMARK_IDS:
            validated.landmark = None
        return validated
    except (
        urllib.error.URLError,
        TimeoutError,
        KeyError,
        IndexError,
        json.JSONDecodeError,
        ValidationError,
        ValueError,
    ):
        return None


def parse_natural_search(query: str) -> tuple[ParsedSearchFilters, Literal["llm", "keyword_fallback"]]:
    """Parse free-text search query via backend LLM with automatic keyword fallback."""
    llm_result = _call_llm_parse(query)
    if llm_result is not None:
        return llm_result, "llm"
    return keyword_parse_query(query), "keyword_fallback"
