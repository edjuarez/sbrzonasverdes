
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

const API_URL = import.meta.env.VITE_API_URL;

export async function getHeroContent(): Promise<HeroContent> {
  const response = await fetch(`${API_URL}/api/home/hero`);

  if (!response.ok) {
    throw new Error('No se pudo obtener el contenido del Hero');
  }

  return response.json();
}

export function getHeroImageUrl(key: string): string {
  return `${API_URL}/api/media?key=${encodeURIComponent(key)}`;
}
