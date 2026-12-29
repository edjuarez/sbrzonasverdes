
import { useEffect, useState } from "react";
import { getWorks, type Work } from "../services/worksService";

function WorksApiTest() {
  const [works, setWorks] = useState<Work[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getWorks()
      .then(setWorks)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Cargando trabajos...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <pre>{JSON.stringify(works, null, 2)}</pre>
  );
}

export default WorksApiTest;
