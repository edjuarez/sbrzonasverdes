import { useEffect, useState } from "react";
import Navbar from "../../../components/layout/Navbar";
import Footer from "../../home/sections/Footer";
import { getWorks, type Work } from "../services/worksService";

export default function WorksPage() {
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getWorks()
      .then(setWorks)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-background">
        <section className="mx-auto max-w-[1200px] px-page py-20 md:py-28">
          <div className="mb-16 max-w-2xl">
            <p className="mb-4 text-sm font-medium uppercase tracking-widest text-secondary">
              Nuestro trabajo
            </p>

            <h1 className="mb-6 text-4xl font-medium tracking-tight text-primary md:text-6xl">
              Trabajos realizados
            </h1>

            <p className="text-base leading-relaxed text-muted md:text-lg">
              Conocé algunos de nuestros trabajos de mantenimiento de piscinas
              y cuidado de jardines y zonas verdes.
            </p>
          </div>

          {loading && (
            <p className="text-muted">Cargando trabajos...</p>
          )}

          {error && (
            <p className="text-error">{error}</p>
          )}

          {!loading && !error && works.length === 0 && (
            <p className="border-t border-border py-8 text-muted">
              Próximamente compartiremos nuestros trabajos realizados.
            </p>
          )}

          {!loading && !error && works.length > 0 && (
            <div className="space-y-24">
              {works.map((work) => (
                <article key={work.id}>
                  <div className="mb-8 max-w-3xl">
                    <h2 className="mb-3 text-2xl font-medium text-primary md:text-3xl">
                      {work.title}
                    </h2>

                    {work.description && (
                      <p className="leading-relaxed text-muted">
                        {work.description}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {work.media.map((item) => (
                      <div key={item.id} className="overflow-hidden bg-surface">
                        {item.media_type === "image" ? (
                          <img
                            src={item.url}
                            alt={item.alt_text || work.title}
                            className="aspect-[4/3] w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <video
                            src={item.url}
                            controls
                            preload="metadata"
                            className="aspect-[4/3] w-full object-cover"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </>
  );
}