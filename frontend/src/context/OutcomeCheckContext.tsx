import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "lanespot_nagpur_pending_outcome_v1";

export interface PendingOutcome {
  spot_id: number;
  spot_name: string;
  opened_at: string;
}

function readPendingOutcome(): PendingOutcome | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingOutcome>;
    if (
      typeof parsed.spot_id === "number" &&
      typeof parsed.spot_name === "string" &&
      typeof parsed.opened_at === "string"
    ) {
      return {
        spot_id: parsed.spot_id,
        spot_name: parsed.spot_name,
        opened_at: parsed.opened_at,
      };
    }
    return null;
  } catch {
    return null;
  }
}

interface OutcomeCheckContextValue {
  pendingToAsk: PendingOutcome | null;
  markDirectionsOpened: (spotId: number, spotName: string) => void;
  clearPendingOutcome: () => void;
}

const OutcomeCheckContext = createContext<OutcomeCheckContextValue | null>(
  null
);

/**
 * Stores a pending outcome check when "Open walking directions" is tapped.
 * Prompts on next app open (initial mount if already stored) OR when the user
 * returns to this tab after opening Google Maps directions.
 */
export function OutcomeCheckProvider({ children }: { children: ReactNode }) {
  const [pendingToAsk, setPendingToAsk] = useState<PendingOutcome | null>(() =>
    readPendingOutcome()
  );

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const stored = readPendingOutcome();
        if (stored) {
          setPendingToAsk(stored);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const markDirectionsOpened = useCallback((spotId: number, spotName: string) => {
    const record: PendingOutcome = {
      spot_id: spotId,
      spot_name: spotName,
      opened_at: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage errors safely
    }
  }, []);

  const clearPendingOutcome = useCallback(() => {
    setPendingToAsk(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors safely
    }
  }, []);

  return (
    <OutcomeCheckContext.Provider
      value={{ pendingToAsk, markDirectionsOpened, clearPendingOutcome }}
    >
      {children}
    </OutcomeCheckContext.Provider>
  );
}

export function useOutcomeCheck(): OutcomeCheckContextValue {
  const ctx = useContext(OutcomeCheckContext);
  if (!ctx) {
    throw new Error("useOutcomeCheck must be used within OutcomeCheckProvider");
  }
  return ctx;
}
