import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  deriveVerifier,
  KDF_HASH,
  KDF_ITERATIONS,
  KDF_VERSION,
} from "../../../../shared/admin-auth.mjs";
import {
  ApiError,
  getAdminAuthConfig,
  getAdminSession,
  loginAdmin,
  logoutAdmin,
  setCsrfToken,
  setUnauthorizedHandler,
} from "../api/adminApi";
import type { AdminUser } from "../types";
import {
  AdminAuthContext,
  type AdminAuthStatus,
} from "./adminAuth";

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AdminAuthStatus>("loading");
  const [user, setUser] = useState<AdminUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    setUnauthorizedHandler(() => {
      if (!active) {
        return;
      }

      setCsrfToken(null);
      setUser(null);
      setExpiresAt(null);
      setStatus("unauthenticated");
    });

    getAdminSession()
      .then((session) => {
        if (!active) {
          return;
        }

        setCsrfToken(session.csrfToken);
        setUser(session.user);
        setExpiresAt(session.expiresAt);
        setStatus("authenticated");
      })
      .catch(() => {
        if (!active) {
          return;
        }

        setCsrfToken(null);
        setUser(null);
        setExpiresAt(null);
        setStatus("unauthenticated");
      });

    return () => {
      active = false;
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const config = await getAdminAuthConfig();

    if (
      !config ||
      typeof config.salt !== "string" ||
      !config.kdf ||
      config.kdf.algorithm !== "PBKDF2-HMAC-SHA-256" ||
      config.kdf.hash !== KDF_HASH ||
      config.kdf.iterations !== KDF_ITERATIONS ||
      config.kdf.version !== KDF_VERSION
    ) {
      throw new ApiError(
        "La configuración de seguridad del servidor no es compatible.",
      );
    }

    const verifier = await deriveVerifier(
      password,
      config.salt,
      config.kdf.iterations,
    );
    const session = await loginAdmin(username.trim(), verifier);

    setCsrfToken(session.csrfToken);
    setUser(session.user);
    setExpiresAt(session.expiresAt);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    await logoutAdmin().catch(() => undefined);
    setCsrfToken(null);
    setUser(null);
    setExpiresAt(null);
    setStatus("unauthenticated");
  }, []);

  const value = useMemo(
    () => ({ status, user, expiresAt, login, logout }),
    [status, user, expiresAt, login, logout],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}
