import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

interface CompareEntry {
  id: number;
  name: string;
}

interface CompareContextValue {
  selected: CompareEntry[];
  isSelected: (spotId: number) => boolean;
  toggleCompare: (spotId: number, name: string) => "added" | "removed" | "full";
  removeCompare: (spotId: number) => void;
  clearCompare: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<CompareEntry[]>([]);

  const isSelected = useCallback(
    (spotId: number) => selected.some((item) => item.id === spotId),
    [selected]
  );

  const toggleCompare = useCallback(
    (spotId: number, name: string): "added" | "removed" | "full" => {
      if (selected.some((item) => item.id === spotId)) {
        setSelected((prev) => prev.filter((item) => item.id !== spotId));
        return "removed";
      }
      if (selected.length >= 2) {
        return "full";
      }
      setSelected((prev) => [...prev, { id: spotId, name }]);
      return "added";
    },
    [selected]
  );

  const removeCompare = useCallback((spotId: number) => {
    setSelected((prev) => prev.filter((item) => item.id !== spotId));
  }, []);

  const clearCompare = useCallback(() => {
    setSelected([]);
  }, []);

  return (
    <CompareContext.Provider
      value={{
        selected,
        isSelected,
        toggleCompare,
        removeCompare,
        clearCompare,
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error("useCompare must be used within CompareProvider");
  }
  return ctx;
}
