import { apiUrl } from "../../../services/api";

export interface WorkMedia {
  id: string;
  media_type: "image" | "video";
  alt_text: string | null;
  position: number;
  url: string;
}

export interface Work {
  id: string;
  title: string;
  description: string | null;
  position: number;
  created_at: string;
  media: WorkMedia[];
}

export async function getWorks(): Promise<Work[]> {
  const response = await fetch(apiUrl("/api/works"));

  if (!response.ok) {
    throw new Error("No se pudieron obtener los trabajos");
  }

  return response.json();
}