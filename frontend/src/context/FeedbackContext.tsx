import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

export type FeedbackVariant = "success" | "error" | "rate_limit";

export interface ToastItem {
  id: number;
  variant: FeedbackVariant;
  title: string;
  message?: string;
}

export interface DialogPayload {
  variant: FeedbackVariant;
  title: string;
  message: string;
  confirmLabel?: string;
}

interface FeedbackContextValue {
  toasts: ToastItem[];
  dialog: DialogPayload | null;
  showToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: number) => void;
  openDialog: (payload: DialogPayload) => void;
  closeDialog: () => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<DialogPayload | null>(null);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const openDialog = useCallback((payload: DialogPayload) => {
    setDialog(payload);
  }, []);

  const closeDialog = useCallback(() => {
    setDialog(null);
  }, []);

  return (
    <FeedbackContext.Provider
      value={{
        toasts,
        dialog,
        showToast,
        dismissToast,
        openDialog,
        closeDialog,
      }}
    >
      {children}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback must be used within FeedbackProvider");
  }
  return ctx;
}
