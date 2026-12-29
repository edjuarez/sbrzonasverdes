
import { useEffect, useState } from 'react';

const images = [
  {
    src: '/images/projects/projects_1.webp',
    alt: 'Piscina residencial',
    className: 'md:col-span-2 md:row-span-2',
  },
  {
    src: '/images/projects/projects_2.webp',
    alt: 'Jardín cuidado',
    className: '',
  },
  {
    src: '/images/projects/projects_3.jpg',
    alt: 'Zona verde residencial',
    className: '',
  },
  {
    src: '/images/projects/projects_4.webp',
    alt: 'Piscina exterior',
    className: '',
  },
  {
    src: '/images/projects/projects_5.jpg',
    alt: 'Jardín y espacios exteriores',
    className: '',
  },
];

export default function ProjectGallery() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const closeGallery = () => setActiveIndex(null);

  const showNext = () => {
    setActiveIndex((prev) =>
      prev === null ? null : (prev + 1) % images.length
    );
  };

  const showPrevious = () => {
    setActiveIndex((prev) =>
      prev === null
        ? null
        : (prev - 1 + images.length) % images.length
    );
  };

  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeGallery();
      if (event.key === 'ArrowRight') showNext();
      if (event.key === 'ArrowLeft') showPrevious();
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIndex]);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:grid-rows-2 md:gap-5">
        {images.map((image, index) => (
          <button
            key={image.src}
            type="button"
            onClick={() => setActiveIndex(index)}
            aria-label={`Ampliar imagen: ${image.alt}`}
            className={`group relative min-h-40 overflow-hidden md:min-h-64 ${image.className}`}
          >
            <img
              src={image.src}
              alt={image.alt}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />

            <div className="absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/15" />
          </button>
        ))}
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
            src={images[activeIndex].src}
            alt={images[activeIndex].alt}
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
            {activeIndex + 1} / {images.length}
          </span>
        </div>
      )}
    </>
  );
}
