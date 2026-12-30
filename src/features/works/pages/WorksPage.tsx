
import { useEffect, useMemo, useState } from "react";
/* import Navbar from "../../../components/layout/Navbar";
import Footer from "../../home/sections/Footer"; */
import { getWorks, type Work } from "../services/worksService";

type GalleryImage = {
  url: string;
  alt: string;
};

export default function WorksPage() {
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    getWorks()
      .then(setWorks)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const galleryImages = useMemo<GalleryImage[]>(
    () =>
      works.flatMap((work) =>
        work.media
          .filter((item) => item.media_type === "image")
          .map((item) => ({
            url: item.url,
            alt: item.alt_text || work.title,
          })),
      ),
    [works],
  );

  const openGallery = (index: number) => {
    setActiveIndex(index);
  };

  const closeGallery = () => setActiveIndex(null);

  const showNext = () => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev + 1) % galleryImages.length
    );
  };

  const showPrevious = () => {
    setActiveIndex((prev) =>
      prev === null
        ? null
        : (prev - 1 + galleryImages.length) % galleryImages.length
    );
  };

  useEffect(() => {
    if (activeIndex === null) return;

    const total = galleryImages.length;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveIndex(null);
      }
      if (event.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null || total === 0 ? null : (prev + 1) % total,
        );
      }
      if (event.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null || total === 0 ? null : (prev - 1 + total) % total,
        );
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, galleryImages.length]);

  return (
    <>
      <div className="min-h-screen bg-background">
        <section className="mx-auto max-w-[1200px] px-page py-20 md:py-28">
          <div className="mb-16 max-w-2xl">
            <p className="mb-4 text-sm font-medium uppercase tracking-widest text-secondary">
              Nuestro trabajo
            </p>

            <h1 className="mb-6 max-w-lg text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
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
                    {work.media.map((item) => {
                      const imageIndex = galleryImages.findIndex(
                        (image) => image.url === item.url
                      );

                      return (
                        <div
                          key={item.id}
                          className="overflow-hidden bg-surface"
                        >
                          {item.media_type === "image" ? (
                            <button
                              type="button"
                              onClick={() => openGallery(imageIndex)}
                              aria-label={`Ampliar imagen: ${item.alt_text || work.title}`}
                              className="group relative block w-full overflow-hidden"
                            >
                              <img
                                src={item.url}
                                alt={item.alt_text || work.title}
                                className="aspect-[4/3] w-full object-cover transition-transform duration-700 group-hover:scale-105"
                                loading="lazy"
                              />

                              <div className="absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/15" />
                            </button>
                          ) : (
                            <video
                              src={item.url}
                              controls
                              preload="metadata"
                              className="aspect-[4/3] w-full object-cover"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Galería de imágenes"
          onClick={closeGallery}
        >
          <button
            type="button"
            onClick={closeGallery}
            aria-label="Cerrar galería"
            className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
          >
            <span className="text-2xl leading-none">&times;</span>
          </button>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              showPrevious();
            }}
            aria-label="Imagen anterior"
            className="absolute left-3 z-10 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:left-8"
          >
            <span className="text-3xl leading-none">‹</span>
          </button>

          <img
            src={galleryImages[activeIndex].url}
            alt={galleryImages[activeIndex].alt}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[85vh] max-w-[85vw] object-contain"
          />

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              showNext();
            }}
            aria-label="Imagen siguiente"
            className="absolute right-3 z-10 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:right-8"
          >
            <span className="text-3xl leading-none">›</span>
          </button>

          <span className="absolute bottom-5 text-sm text-white/70">
            {activeIndex + 1} / {galleryImages.length}
          </span>
        </div>
      )}
    </>
  );
}
