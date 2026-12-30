import { apiUrl } from "../../../services/api";
import type { ContentSection } from "../types";

export async function getPublishedContentSections(
  pageKey: string,
  slotKey: string,
): Promise<ContentSection[]> {
  const query = new URLSearchParams({ page: pageKey, slot: slotKey });
  const response = await fetch(apiUrl(`/api/content-sections?${query}`));

  if (!response.ok) {
    throw new Error(`Error al obtener secciones adicionales: ${response.status}`);
  }

  return response.json() as Promise<ContentSection[]>;
}
