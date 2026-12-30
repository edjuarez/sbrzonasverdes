import { createContext, useContext } from "react";
import type { AdminUser } from "../types";

export type AdminAuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface AdminAuthContextValue {
  status: AdminAuthStatus;
  user: AdminUser | null;
  expiresAt: number | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AdminAuthContext =
  createContext<AdminAuthContextValue | null>(null);

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);

  if (!context) {
    throw new Error(
      "useAdminAuth debe utilizarse dentro de AdminAuthProvider",
    );
  }

  return context;
}
