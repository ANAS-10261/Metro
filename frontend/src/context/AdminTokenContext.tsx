import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { verifyAdminToken } from "../lib/api";

const STORAGE_KEY = "lanespot_nagpur_admin_token_v1";

function readToken(): string {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

interface AdminTokenContextValue {
  adminToken: string;
  isUnlocked: boolean;
  unlockWithToken: (candidate: string) => Promise<boolean>;
  clearToken: () => void;
}

const AdminTokenContext = createContext<AdminTokenContextValue | null>(null);

export function AdminTokenProvider({ children }: { children: ReactNode }) {
  const [adminToken, setAdminToken] = useState<string>(readToken);

  const unlockWithToken = useCallback(async (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) return false;
    const valid = await verifyAdminToken(trimmed);
    if (valid) {
      setAdminToken(trimmed);
      try {
        window.sessionStorage.setItem(STORAGE_KEY, trimmed);
      } catch {
        // Safely ignore storage errors
      }
      return true;
    }
    return false;
  }, []);

  const clearToken = useCallback(() => {
    setAdminToken("");
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Safely ignore storage errors
    }
  }, []);

  return (
    <AdminTokenContext.Provider
      value={{
        adminToken,
        isUnlocked: adminToken.length > 0,
        unlockWithToken,
        clearToken,
      }}
    >
      {children}
    </AdminTokenContext.Provider>
  );
}

export function useAdminToken(): AdminTokenContextValue {
  const ctx = useContext(AdminTokenContext);
  if (!ctx) {
    throw new Error("useAdminToken must be used within AdminTokenProvider");
  }
  return ctx;
}
