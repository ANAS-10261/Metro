import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { occupySpot, releaseSpot } from "../lib/api";
import { getAnonymousDeviceId } from "../lib/deviceId";
import type { ParkingSpot, RuleWindow } from "../types/spot";

const STORAGE_KEY = "lanespot_nagpur_park_timer_v1";

export interface ParkedSession {
  spot_id: number;
  spot_name: string;
  parked_at: string;
  car_lat: number;
  car_lng: number;
  rule_windows: RuleWindow[];
}

function readParkedSession(): ParkedSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ParkedSession>;
    if (
      typeof parsed.spot_id === "number" &&
      typeof parsed.parked_at === "string" &&
      typeof parsed.car_lat === "number" &&
      typeof parsed.car_lng === "number"
    ) {
      return {
        spot_id: parsed.spot_id,
        spot_name: parsed.spot_name ?? `Spot #${parsed.spot_id}`,
        parked_at: parsed.parked_at,
        car_lat: parsed.car_lat,
        car_lng: parsed.car_lng,
        rule_windows: Array.isArray(parsed.rule_windows)
          ? parsed.rule_windows
          : [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

interface ParkTimerContextValue {
  parked: ParkedSession | null;
  startParking: (spot: ParkingSpot) => Promise<void>;
  clearParking: () => Promise<void>;
}

const ParkTimerContext = createContext<ParkTimerContextValue | null>(null);

export function ParkTimerProvider({ children }: { children: ReactNode }) {
  const [parked, setParked] = useState<ParkedSession | null>(readParkedSession);

  useEffect(() => {
    try {
      if (parked) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parked));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Safely ignore storage errors
    }
  }, [parked]);

  const startParking = useCallback(async (spot: ParkingSpot) => {
    setParked({
      spot_id: spot.id,
      spot_name: spot.name,
      parked_at: new Date().toISOString(),
      car_lat: spot.lat,
      car_lng: spot.lng,
      rule_windows: spot.rule_windows ?? [],
    });

    try {
      await occupySpot(spot.id, getAnonymousDeviceId());
    } catch {
      // Keep local park timer working even if offline
    }
    window.dispatchEvent(new CustomEvent("lanespot:occupancy-changed"));
  }, []);

  const clearParking = useCallback(async () => {
    const current = parked;
    setParked(null);
    if (current) {
      try {
        await releaseSpot(current.spot_id, getAnonymousDeviceId());
      } catch {
        // Safely ignore if offline
      }
    }
    window.dispatchEvent(new CustomEvent("lanespot:occupancy-changed"));
  }, [parked]);

  return (
    <ParkTimerContext.Provider value={{ parked, startParking, clearParking }}>
      {children}
    </ParkTimerContext.Provider>
  );
}

export function useParkTimer(): ParkTimerContextValue {
  const ctx = useContext(ParkTimerContext);
  if (!ctx) {
    throw new Error("useParkTimer must be used within ParkTimerProvider");
  }
  return ctx;
}
