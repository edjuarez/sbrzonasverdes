
import { useEffect, useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

interface HeroImage {
  id: string;
  src: string;
  alt: string;
}

interface HeroGalleryProps {
  images: HeroImage[];
  interval?: number;
}

function HeroGallery({
  images,
  interval = 5000,
}: HeroGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  const hasMultipleImages = images.length > 1;

  useEffect(() => {
    if (!hasMultipleImages) return;

    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % images.length);
    }, interval);

    return () => clearInterval(timer);
  }, [images.length, interval, hasMultipleImages]);

  const goToPrevious = () => {
    setActiveIndex((current) =>
      current === 0 ? images.length - 1 : current - 1,
    );
  };

  const goToNext = () => {
    setActiveIndex((current) => (current + 1) % images.length);
  };

  if (images.length === 0) return null;

  return (
    <div className="absolute inset-0">
      {images.map((image, index) => (
        <img
          key={image.id}
          src={image.src}
          alt={image.alt}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            index === activeIndex ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {hasMultipleImages && (
        <>
          <button
            type="button"
            onClick={goToPrevious}
            aria-label="Imagen anterior"
            className="absolute left-5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/30 p-3 text-white transition hover:bg-black/60"
          >
            <FiChevronLeft size={24} />
          </button>

          <button
            type="button"
            onClick={goToNext}
            aria-label="Imagen siguiente"
            className="absolute right-5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/30 p-3 text-white transition hover:bg-black/60"
          >
            <FiChevronRight size={24} />
          </button>

          <div className="absolute bottom-8 left-1/2 z-20 flex -translate-x-1/2 gap-2">
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Mostrar imagen ${index + 1}`}
                aria-current={index === activeIndex}
                className={`h-2 rounded-full transition-all ${
                  index === activeIndex
                    ? 'w-8 bg-white'
                    : 'w-2 bg-white/50 hover:bg-white'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default HeroGallery;
