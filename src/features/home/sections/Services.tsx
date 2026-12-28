
import ServiceCard from '../components/ServiceCard';

const services = [
  {
    title: 'Mantenimiento de piscinas',
    description:
      'Limpieza, cuidado y mantenimiento del agua para que tu piscina esté siempre en las mejores condiciones.',
    image: '/images/services/pool.jpg',
    imageAlt: 'Piscina limpia y cuidada',
  },
  {
    title: 'Jardinería y zonas verdes',
    description:
      'Cuidado de jardines, césped y espacios exteriores para mantenerlos limpios, verdes y cuidados.',
    image: '/images/services/garden.jpg',
    imageAlt: 'Jardín verde y bien mantenido',
  },
];

export default function Services() {
  return (
    <section
      id="servicios"
      className="bg-background px-6 py-20 lg:px-10 lg:py-28"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section heading */}
        <div className="mb-14 max-w-2xl">
          <span className="mb-4 block text-sm font-medium uppercase tracking-widest text-secondary">
            Nuestros servicios
          </span>

          <h2 className="text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
            Soluciones para disfrutar tus espacios
          </h2>
        </div>

        {/* Service cards */}
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:gap-16">
          {services.map((service) => (
            <ServiceCard key={service.title} {...service} />
          ))}
        </div>
      </div>
    </section>
  );
}
