import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FiChevronLeft,
  FiChevronRight,
  FiImage,
  FiVideo,
  FiX,
} from "react-icons/fi";
import {
  getGallery,
  type GalleryContent,
  type GalleryItem,
} from "../services/galleryService";

type GalleryFilter = "all" | "image" | "video";

const filterOptions: Array<{ value: GalleryFilter; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "image", label: "Imágenes" },
  { value: "video", label: "Videos" },
];

function filterFromQuery(value: string | null): GalleryFilter {
  if (value === "imagenes") {
    return "image";
  }

  if (value === "videos") {
    return "video";
  }

  return "all";
}

function queryFromFilter(filter: GalleryFilter) {
  if (filter === "image") {
    return "imagenes";
  }

  if (filter === "video") {
    return "videos";
  }

  return null;
}

function itemAspectClass(item: GalleryItem, index: number) {
  if (item.media_type === "video") {
    return "aspect-video";
  }

  return index % 3 === 1 ? "aspect-[4/5]" : "aspect-[4/3]";
}

export default function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [gallery, setGallery] = useState<GalleryContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);

  const activeFilter = filterFromQuery(searchParams.get("tipo"));

  useEffect(() => {
    let active = true;

    getGallery()
      .then((data) => {
        if (active) {
          setGallery(data);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar la galería",
          );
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
  }, []);

  const items = useMemo(() => gallery?.items ?? [], [gallery]);

  const filteredItems = useMemo(
    () =>
      activeFilter === "all"
        ? items
        : items.filter((item) => item.media_type === activeFilter),
    [items, activeFilter],
  );

  const filteredImages = useMemo(
    () => filteredItems.filter((item) => item.media_type === "image"),
    [filteredItems],
  );

  const activeImage =
    activeImageId === null
      ? null
      : filteredImages.find((image) => image.id === activeImageId) ?? null;
  const activeImageIndex = activeImage
    ? filteredImages.findIndex((image) => image.id === activeImage.id)
    : -1;

  useEffect(() => {
    if (
      activeImageId === null ||
      filteredImages.length === 0 ||
      !filteredImages.some((image) => image.id === activeImageId)
    ) {
      return;
    }

    const total = filteredImages.length;
    const moveActiveImage = (direction: -1 | 1) => {
      setActiveImageId((previous) => {
        const index = filteredImages.findIndex((image) => image.id === previous);

        if (index < 0) {
          return null;
        }

        return filteredImages[(index + direction + total) % total].id;
      });
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveImageId(null);
      }

      if (event.key === "ArrowRight") {
        moveActiveImage(1);
      }

      if (event.key === "ArrowLeft") {
        moveActiveImage(-1);
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeImageId, filteredImages]);

  const handleFilterChange = (filter: GalleryFilter) => {
    const nextParams = new URLSearchParams(searchParams);
    const queryValue = queryFromFilter(filter);

    if (queryValue) {
      nextParams.set("tipo", queryValue);
    } else {
      nextParams.delete("tipo");
    }

    setActiveImageId(null);
    setSearchParams(nextParams);
  };

  const openImage = (itemId: string) => {
    if (filteredImages.some((image) => image.id === itemId)) {
      setActiveImageId(itemId);
    }
  };

  const closeLightbox = () => setActiveImageId(null);

  const moveLightboxImage = (direction: -1 | 1) => {
    setActiveImageId((previous) => {
      const index = filteredImages.findIndex((image) => image.id === previous);

      if (index < 0 || filteredImages.length === 0) {
        return null;
      }

      return filteredImages[
        (index + direction + filteredImages.length) % filteredImages.length
      ].id;
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <section className="mx-auto max-w-[1200px] px-page py-20 md:py-28">
        <div className="mb-14 max-w-2xl">
          <p className="mb-4 text-sm font-medium uppercase tracking-widest text-secondary">
            Galería
          </p>

          <h1 className="mb-6 max-w-xl text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
            {gallery?.title || "Galería"}
          </h1>

          <p className="text-base leading-relaxed text-muted md:text-lg">
            {gallery?.description ||
              "Imágenes y videos de nuestros trabajos de mantenimiento de piscinas, jardinería y zonas verdes."}
          </p>
        </div>

        <div className="mb-10 flex flex-wrap items-center gap-2">
          {filterOptions.map((option) => {
            const isActive = activeFilter === option.value;

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleFilterChange(option.value)}
                aria-pressed={isActive}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-text hover:border-secondary hover:text-primary"
                }`}
              >
                {option.value === "image" && <FiImage size={15} />}
                {option.value === "video" && <FiVideo size={15} />}
                {option.label}
              </button>
            );
          })}
        </div>

        {loading && <p className="text-muted">Cargando galería...</p>}

        {!loading && error && <p className="text-error">{error}</p>}

        {!loading && !error && items.length === 0 && (
          <p className="border-t border-border py-8 text-muted">
            Próximamente compartiremos imágenes y videos de nuestros trabajos.
          </p>
        )}

        {!loading && !error && items.length > 0 && filteredItems.length === 0 && (
          <p className="border-t border-border py-8 text-muted">
            No hay contenido disponible en este filtro.
          </p>
        )}

        {!loading && !error && filteredItems.length > 0 && (
          <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
            {filteredItems.map((item, index) => (
              <article
                key={item.id}
                className="mb-5 break-inside-avoid overflow-hidden border border-border bg-surface"
              >
                {item.media_type === "image" ? (
                  <button
                    type="button"
                    onClick={() => openImage(item.id)}
                    aria-label={`Ampliar imagen: ${
                      item.title || "sin título"
                    }`}
                    className="group relative block w-full overflow-hidden bg-surface"
                  >
                    <img
                      src={item.url}
                      alt={item.title || "Imagen de la galería"}
                      loading="lazy"
                      decoding="async"
                      className={`w-full object-cover transition-transform duration-700 group-hover:scale-105 ${itemAspectClass(
                        item,
                        index,
                      )}`}
                    />

                    <span className="absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/15" />
                  </button>
                ) : (
                  <video
                    src={item.url}
                    controls
                    preload="metadata"
                    playsInline
                    className={`w-full bg-black object-contain ${
                      itemAspectClass(item, index)
                    }`}
                  />
                )}

                <div className="p-4">
                  <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-secondary">
                    {item.media_type === "video" ? (
                      <FiVideo size={14} />
                    ) : (
                      <FiImage size={14} />
                    )}
                    {item.media_type === "video" ? "Video" : "Imagen"}
                  </div>

                  {item.title && (
                    <h2 className="text-lg font-medium text-primary">
                      {item.title}
                    </h2>
                  )}

                  {item.description && (
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      {item.description}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {activeImage && activeImageIndex >= 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada de la galería"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            aria-label="Cerrar imagen ampliada"
            className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
          >
            <FiX size={22} />
          </button>

          {filteredImages.length > 1 && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                moveLightboxImage(-1);
              }}
              aria-label="Imagen anterior"
              className="absolute left-3 z-10 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:left-8"
            >
              <FiChevronLeft size={26} />
            </button>
          )}

          <figure
            className="flex max-h-[88vh] max-w-[88vw] flex-col items-center"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={activeImage.url}
              alt={activeImage.title || "Imagen de la galería"}
              className="max-h-[78vh] max-w-[88vw] object-contain"
            />

            <figcaption className="mt-4 max-w-2xl text-center text-sm text-white/80">
              {activeImage.title && (
                <span className="block font-medium text-white">
                  {activeImage.title}
                </span>
              )}
              {activeImage.description && (
                <span className="mt-1 block text-white/70">
                  {activeImage.description}
                </span>
              )}
            </figcaption>
          </figure>

          {filteredImages.length > 1 && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                moveLightboxImage(1);
              }}
              aria-label="Imagen siguiente"
              className="absolute right-3 z-10 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:right-8"
            >
              <FiChevronRight size={26} />
            </button>
          )}

          <span className="absolute bottom-5 text-sm text-white/70">
            {activeImageIndex + 1} / {filteredImages.length}
          </span>
        </div>
      )}
    </div>
  );
}
