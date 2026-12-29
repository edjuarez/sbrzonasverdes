
const API_URL = import.meta.env.VITE_API_URL;

export interface Work {
  id: string;
  title: string;
  description: string | null;
  position: number;
  created_at: string;
}

export async function getWorks(): Promise<Work[]> {
  const response = await fetch(`${API_URL}/api/works`);

  if (!response.ok) {
    throw new Error("No se pudieron obtener los trabajos");
  }

  return response.json();
}
