import { apiUrl } from "./api";

export interface SiteSettings {
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  serviceArea: string;
  social: {
    instagram: string;
    facebook: string;
    youtube: string;
  };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const response = await fetch(apiUrl("/api/settings"));

  if (!response.ok) {
    throw new Error("No se pudo obtener la configuración del sitio");
  }

  return response.json();
}