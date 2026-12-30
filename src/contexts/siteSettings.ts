import { createContext, useContext } from "react";
import type { SiteSettings } from "../services/siteSettingsService";

export interface SiteSettingsContextType {
  settings: SiteSettings | null;
  loading: boolean;
  error: string | null;
}

export const SiteSettingsContext =
  createContext<SiteSettingsContextType | null>(null);

export function useSiteSettings() {
  const context = useContext(SiteSettingsContext);

  if (!context) {
    throw new Error(
      "useSiteSettings debe utilizarse dentro de SiteSettingsProvider",
    );
  }

  return context;
}
