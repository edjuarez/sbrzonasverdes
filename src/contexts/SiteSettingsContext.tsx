import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  getSiteSettings,
  type SiteSettings,
} from "../services/siteSettingsService";

interface SiteSettingsContextType {
  settings: SiteSettings | null;
  loading: boolean;
  error: string | null;
}

const SiteSettingsContext = createContext<SiteSettingsContextType | null>(
  null,
);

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
    getSiteSettings()
      .then(setSettings)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ settings, loading, error }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  const context = useContext(SiteSettingsContext);

  if (!context) {
    throw new Error(
      "useSiteSettings debe utilizarse dentro de SiteSettingsProvider",
    );
  }

  return context;
}