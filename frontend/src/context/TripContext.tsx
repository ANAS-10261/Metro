import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "lanespot_nagpur_saved_trip_v1";

export interface SavedTrip {
  destinationId: string;
  destinationName: string;
  preferredSpotIds: number[]; // up to 3 lanes
}

const DEFAULT_TRIP: SavedTrip = {
  destinationId: "main-road-stop",
  destinationName: "Dharampeth main road stop",
  preferredSpotIds: [],
};

function readTrip(): SavedTrip {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TRIP;
    const parsed = JSON.parse(raw) as Partial<SavedTrip>;
    return {
      destinationId:
        typeof parsed.destinationId === "string"
          ? parsed.destinationId
          : DEFAULT_TRIP.destinationId,
      destinationName:
        typeof parsed.destinationName === "string"
          ? parsed.destinationName
          : DEFAULT_TRIP.destinationName,
      preferredSpotIds: Array.isArray(parsed.preferredSpotIds)
        ? parsed.preferredSpotIds
            .filter((n): n is number => typeof n === "number")
            .slice(0, 3)
        : [],
    };
  } catch {
    return DEFAULT_TRIP;
  }
}

interface TripContextValue {
  trip: SavedTrip;
  setTripDestination: (id: string, name: string) => void;
  isPreferredLane: (spotId: number) => boolean;
  togglePreferredLane: (spotId: number) => "added" | "removed" | "full";
  removePreferredLane: (spotId: number) => void;
  clearTripLanes: () => void;
}

const TripContext = createContext<TripContextValue | null>(null);

export function TripProvider({ children }: { children: ReactNode }) {
  const [trip, setTrip] = useState<SavedTrip>(readTrip);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trip));
    } catch {
      // Ignore storage errors safely
    }
  }, [trip]);

  const setTripDestination = useCallback((id: string, name: string) => {
    setTrip((prev) => ({ ...prev, destinationId: id, destinationName: name }));
  }, []);

  const isPreferredLane = useCallback(
    (spotId: number) => trip.preferredSpotIds.includes(spotId),
    [trip.preferredSpotIds]
  );

  const togglePreferredLane = useCallback(
    (spotId: number): "added" | "removed" | "full" => {
      if (trip.preferredSpotIds.includes(spotId)) {
        setTrip((prev) => ({
          ...prev,
          preferredSpotIds: prev.preferredSpotIds.filter((id) => id !== spotId),
        }));
        return "removed";
      }
      if (trip.preferredSpotIds.length >= 3) {
        return "full";
      }
      setTrip((prev) => ({
        ...prev,
        preferredSpotIds: [...prev.preferredSpotIds, spotId],
      }));
      return "added";
    },
    [trip.preferredSpotIds]
  );

  const removePreferredLane = useCallback((spotId: number) => {
    setTrip((prev) => ({
      ...prev,
      preferredSpotIds: prev.preferredSpotIds.filter((id) => id !== spotId),
    }));
  }, []);

  const clearTripLanes = useCallback(() => {
    setTrip((prev) => ({ ...prev, preferredSpotIds: [] }));
  }, []);

  return (
    <TripContext.Provider
      value={{
        trip,
        setTripDestination,
        isPreferredLane,
        togglePreferredLane,
        removePreferredLane,
        clearTripLanes,
      }}
    >
      {children}
    </TripContext.Provider>
  );
}

export function useTrip(): TripContextValue {
  const ctx = useContext(TripContext);
  if (!ctx) {
    throw new Error("useTrip must be used within TripProvider");
  }
  return ctx;
}
