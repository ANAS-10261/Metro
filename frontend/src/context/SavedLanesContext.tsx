import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "lanespot_nagpur_saved_lanes_v1";

function readSavedIds(): number[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is number => typeof item === "number");
  } catch {
    return [];
  }
}

interface SavedLanesContextValue {
  savedIds: number[];
  isSaved: (spotId: number) => boolean;
  toggleSaved: (spotId: number) => boolean;
  removeSaved: (spotId: number) => void;
}

const SavedLanesContext = createContext<SavedLanesContextValue | null>(null);

export function SavedLanesProvider({ children }: { children: ReactNode }) {
  const [savedIds, setSavedIds] = useState<number[]>(readSavedIds);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage errors safely
    }
  }, [savedIds]);

  const isSaved = useCallback(
    (spotId: number) => savedIds.includes(spotId),
    [savedIds]
  );

  const toggleSaved = useCallback((spotId: number): boolean => {
    let added = false;
    setSavedIds((prev) => {
      if (prev.includes(spotId)) {
        added = false;
        return prev.filter((id) => id !== spotId);
      }
      added = true;
      return [spotId, ...prev];
    });
    return added;
  }, []);

  const removeSaved = useCallback((spotId: number) => {
    setSavedIds((prev) => prev.filter((id) => id !== spotId));
  }, []);

  return (
    <SavedLanesContext.Provider
      value={{ savedIds, isSaved, toggleSaved, removeSaved }}
    >
      {children}
    </SavedLanesContext.Provider>
  );
}

export function useSavedLanes(): SavedLanesContextValue {
  const ctx = useContext(SavedLanesContext);
  if (!ctx) {
    throw new Error("useSavedLanes must be used within SavedLanesProvider");
  }
  return ctx;
}
