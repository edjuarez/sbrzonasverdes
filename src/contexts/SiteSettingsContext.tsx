import { useEffect, useState, type ReactNode } from "react";
import {
  getSiteSettings,
  type SiteSettings,
} from "../services/siteSettingsService";
import { SiteSettingsContext } from "./siteSettings";

interface SiteSettingsProviderProps {
  children: ReactNode;
}

export function SiteSettingsProvider({
  children,
}: SiteSettingsProviderProps) {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getSiteSettings()
      .then((data) => {
        if (active) {
          setSettings(data);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ settings, loading, error }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}
