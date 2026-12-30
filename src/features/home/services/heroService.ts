import { apiUrl } from "../../../services/api";

export interface HeroSlide {
  image: string;
  alt: string;
}

export interface HeroContent {
  title: string;
  description: string;
  buttonText: string;
  buttonLink?: string;
  slides: HeroSlide[];
}

export async function getHeroContent(): Promise<HeroContent> {
  const response = await fetch(apiUrl("/api/home/hero"));

  if (!response.ok) {
    throw new Error('No se pudo obtener el contenido del Hero');
  }

  return response.json();
}

export function getHeroImageUrl(key: string): string {
  return apiUrl(`/api/media?key=${encodeURIComponent(key)}`);
}
