const API_URL = import.meta.env.VITE_API_URL;

export type GalleryMediaType = "image" | "video";

export interface GalleryItem {
  id: string;
  title: string;
  description: string | null;
  media_type: GalleryMediaType;
  position: number;
  url: string;
}

export interface GalleryContent {
  title: string;
  description: string;
  items: GalleryItem[];
}

export async function getGallery(): Promise<GalleryContent> {
  const response = await fetch(`${API_URL}/api/gallery`);

  if (!response.ok) {
    throw new Error("No se pudo obtener la galería");
  }

  return response.json() as Promise<GalleryContent>;
}
