
import { apiUrl } from "../../../services/api";
import type { BenefitIconId } from "../benefitIcons";

export interface MediaItem {
  image: string;
  alt: string;
}

export interface HeroContent {
  title: string;
  description: string;
  buttonText: string;
  buttonLink?: string;
  slides: MediaItem[];
}

export interface AboutContent {
  title: string;
  description: string;
  image: string | null;
}

export interface ServicesContent {
  title: string;
  description: string;
    items: Array<{
    title: string;
    description: string;
    image: string;
    imageAlt: string;
    }>;
  images?: MediaItem[];
}

export interface ProjectsContent {
  title: string;
  description: string;
  featuredMediaIds: string[];
  images?: MediaItem[];
}

export interface BenefitsContent {
  title: string;
  description: string;
  items: Array<{
    title: string;
    description: string;
    icon?: BenefitIconId;
  }>;
}

export interface ContactContent {
  title: string;
  description: string;
  buttonText: string;
}

export interface FooterContent {
  description: string;
  links: Array<{
    label: string;
    url: string;
  }>;
}

export interface HomeContent {
  hero: HeroContent;
  about: AboutContent;
  services: ServicesContent;
  projects: ProjectsContent;
  benefits: BenefitsContent;
  contact: ContactContent;
  footer: FooterContent;
}

async function fetchHomeData<T>(endpoint: string): Promise<T> {
  const response = await fetch(apiUrl(endpoint));

  if (!response.ok) {
    throw new Error(`Error al obtener contenido: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

// Obtiene todas las secciones del Home en una sola petición.
export function getHomeContent(): Promise<HomeContent> {
  return fetchHomeData<HomeContent>("/api/home");
}

// Obtiene una sección individual si alguna vez la necesitamos.
export function getHomeSection<K extends keyof HomeContent>(
  section: K,
): Promise<HomeContent[K]> {
  return fetchHomeData<HomeContent[K]>(`/api/home/${section}`);
}

// Convierte una clave de R2 en la URL del endpoint multimedia del Worker.
export function getMediaUrl(key: string): string {
  return apiUrl(`/api/media?key=${encodeURIComponent(key)}`);
}
