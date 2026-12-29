
import { FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import HeroGallery from '../components/HeroGallery';

const heroImages = [
  {
    id: '1',
    src: '/images/hero/hero_1.webp',
    alt: 'Piscina residencial',
  },
  {
    id: '2',
    src: '/images/hero/hero_2.webp',
    alt: 'Jardín cuidado',
  },
  {
    id: '3',
    src: '/images/hero/hero_3.webp',
    alt: 'Espacio verde',
  },
];

function Hero() {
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
          Piscinas y Jardines
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base text-white/90 sm:text-lg">
          Servicios profesionales de mantenimiento de piscinas y
          jardinería para que disfrutes de tus espacios.
        </p>

        <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row">
          {/* BOTÓN PRINCIPAL */}
          <a
            href="#contacto"
            className="inline-flex items-center gap-3 rounded-md bg-white px-7 py-3.5 text-sm font-semibold text-primary transition-colors hover:bg-secondary-light"
          >
            Contactanos
            <FiArrowRight size={18} />
          </a>

          {/* BOTÓN SECUNDARIO */}
          <Link
            to="/trabajos"
            className="inline-flex items-center gap-3 rounded-md bg-accent px-7 py-3.5 text-sm font-semibold text-primary transition-colors hover:bg-accent-hover"
          >
            Ver trabajos
          </Link>
        </div>
      </div>
    </section>
  );
}

export default Hero;
