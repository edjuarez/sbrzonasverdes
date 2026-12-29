
export default function About() {
  return (
    <section
      id="nosotros"
      className="mx-auto max-w-[1200px] px-page py-20 md:py-28"
    >
      <div className="mx-auto grid max-w-7xl items-stretch gap-10 md:grid-cols-2 md:gap-16">

        {/* Image */}
        <div className="min-h-[450px] md:min-h-full">
          <img
            src="/images/about/about.webp"
            alt="Jardín cuidado y espacios verdes"
            className="h-full w-full object-cover"
          />
        </div>

        {/* Content */}
        <div className="flex flex-col items-start">
          <span className="mb-6 text-sm font-medium uppercase tracking-[0.15em] text-secondary">
            SBR Zonas Verdes
          </span>

          <h2 className="mb-8 max-w-lg text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
            Espacios verdes, siempre en buenas manos
          </h2>

          <div className="flex max-w-xl flex-col gap-5">
            <p className="text-base leading-relaxed text-text md:text-lg">
              Ofrecemos servicios de mantenimiento de piscinas,
              jardinería y zonas verdes en Elche y alrededores.
              Trabajamos para mantener cada espacio limpio,
              cuidado y en las mejores condiciones durante todo
              el año.
            </p>

            <p className="text-base leading-relaxed text-text md:text-lg">
              Nos adaptamos a las necesidades de cada cliente,
              ofreciendo un trato cercano y soluciones prácticas
              para el mantenimiento de jardines, piscinas y
              espacios exteriores.
            </p>
          </div>

          <a
            href="#servicios"
            className="mt-9 inline-flex w-fit items-center gap-3 border-b border-primary pb-2 text-sm font-medium text-primary transition-colors hover:text-secondary"
          >
            Conocé nuestros servicios
          </a>
        </div>

      </div>
    </section>
  );
}
