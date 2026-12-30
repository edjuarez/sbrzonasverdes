
import { FiArrowRight, FiBriefcase } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import HeroGallery from '../components/HeroGallery';
import {
  getMediaUrl,
  type HeroContent,
} from '../services/homeService';

interface HeroProps {
  content: HeroContent;
}

function Hero({ content }: HeroProps) {
  console.log('Hero content:', content);
  const heroImages = content.slides.map((slide, index) => ({
    id: String(index + 1),
    src: getMediaUrl(slide.image),
    alt: slide.alt,
  }));
console.log('Hero images:', heroImages);
  return (
    <section
      id="inicio"
      className="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-primary"
    >
      <HeroGallery images={heroImages} />

      <div className="absolute inset-0 bg-black/50" />

      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-page py-24 text-center">
        <img
          src="/images/hero-logo.webp"
          alt="SBR Zonas Verdes"
          className="mb-8 w-32 object-contain sm:w-47"
        />

        <h1 className="text-4xl font-medium leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
          {content.title}
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base text-white/90 sm:text-lg">
          {content.description}
        </p>

        <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row">
          <a
            href={content.buttonLink || '#contacto'}
            className="inline-flex items-center gap-3 rounded-md bg-white px-7 py-3.5 text-sm font-semibold text-primary transition-colors hover:bg-secondary-light"
          >
            {content.buttonText}
            <FiArrowRight size={18} />
          </a>

          <Link
            to="/trabajos"
            className="inline-flex items-center gap-3 rounded-md bg-accent px-7 py-3.5 text-sm font-semibold text-primary transition-colors hover:bg-accent-hover"
          >
            Ver trabajos
            <FiBriefcase size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default Hero;
