import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  getHomeContent,
  type HomeContent,
} from "../features/home/services/homeService";
import { HomeContentContext } from "./homeContent";

export function HomeContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<HomeContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState(0);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    setRequestId((current) => current + 1);
  }, []);

  useEffect(() => {
    let active = true;

    getHomeContent()
      .then((data) => {
        if (active) {
          setContent(data);
        }
      })
      .catch(() => {
        if (active) {
          setError("No se pudo cargar el contenido.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [requestId]);

  return (
    <HomeContentContext.Provider value={{ content, loading, error, refresh }}>
      {children}
    </HomeContentContext.Provider>
  );
}
