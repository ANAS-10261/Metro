import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { DEMO_BUSY_STREET_STOP, type OriginPoint } from "../types/spot";

export type AppLanguage = "mr" | "hi" | "en";
export type DistanceUnit = "m" | "min";

interface StoredPreferences {
  language: AppLanguage;
  textScale: number;
  highContrast: boolean;
  units: DistanceUnit;
}

const STORAGE_KEY = "lanespot_nagpur_preferences_v1";

const DEFAULT_PREFS: StoredPreferences = {
  language: "mr",
  textScale: 1,
  highContrast: false,
  units: "m",
};

function readStoredPrefs(): StoredPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      language:
        parsed.language === "mr" ||
        parsed.language === "hi" ||
        parsed.language === "en"
          ? parsed.language
          : DEFAULT_PREFS.language,
      textScale:
        typeof parsed.textScale === "number" &&
        parsed.textScale >= 1 &&
        parsed.textScale <= 1.3
          ? parsed.textScale
          : DEFAULT_PREFS.textScale,
      highContrast: Boolean(parsed.highContrast),
      units: parsed.units === "min" ? "min" : "m",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface PreferencesContextValue extends StoredPreferences {
  origin: OriginPoint;
  isUsingBrowserLocation: boolean;
  setLanguage: (lang: AppLanguage) => void;
  setTextScale: (scale: number) => void;
  setHighContrast: (enabled: boolean) => void;
  setUnits: (unit: DistanceUnit) => void;
  setOriginPoint: (origin: OriginPoint, fromBrowser: boolean) => void;
  resetOriginToDharampeth: () => void;
  formatWalkLabel: (distanceM: number, timeMin: number) => string;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<StoredPreferences>(readStoredPrefs);
  const [origin, setOrigin] = useState<OriginPoint>(DEMO_BUSY_STREET_STOP);
  const [isUsingBrowserLocation, setIsUsingBrowserLocation] =
    useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--font-scale", String(prefs.textScale));
    if (prefs.highContrast) {
      root.setAttribute("data-contrast", "high");
    } else {
      root.removeAttribute("data-contrast");
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage failures safely
    }
  }, [prefs]);

  const setLanguage = useCallback((language: AppLanguage) => {
    setPrefs((prev) => ({ ...prev, language }));
  }, []);

  const setTextScale = useCallback((textScale: number) => {
    setPrefs((prev) => ({ ...prev, textScale }));
  }, []);

  const setHighContrast = useCallback((highContrast: boolean) => {
    setPrefs((prev) => ({ ...prev, highContrast }));
  }, []);

  const setUnits = useCallback((units: DistanceUnit) => {
    setPrefs((prev) => ({ ...prev, units }));
  }, []);

  const setOriginPoint = useCallback(
    (nextOrigin: OriginPoint, fromBrowser: boolean) => {
      setOrigin(nextOrigin);
      setIsUsingBrowserLocation(fromBrowser);
    },
    []
  );

  const resetOriginToDharampeth = useCallback(() => {
    setOrigin(DEMO_BUSY_STREET_STOP);
    setIsUsingBrowserLocation(false);
  }, []);

  const formatWalkLabel = useCallback(
    (distanceM: number, timeMin: number) => {
      const distText =
        distanceM >= 1000
          ? `${(distanceM / 1000).toFixed(1)} km`
          : `${distanceM} m`;
      if (prefs.units === "min") {
        return `${timeMin} min walk (${distText})`;
      }
      return `${distText} · ${timeMin} min walk`;
    },
    [prefs.units]
  );

  return (
    <PreferencesContext.Provider
      value={{
        ...prefs,
        origin,
        isUsingBrowserLocation,
        setLanguage,
        setTextScale,
        setHighContrast,
        setUnits,
        setOriginPoint,
        resetOriginToDharampeth,
        formatWalkLabel,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}
