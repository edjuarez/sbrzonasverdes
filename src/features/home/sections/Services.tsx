
import ServiceCard from '../components/ServiceCard';
import type { ServicesContent } from '../services/homeService';

interface ServicesProps {
  content: ServicesContent;
}

export default function Services({ content }: ServicesProps) {
  return (
    <section
      id="servicios"
      className="mx-auto max-w-[1200px] px-page py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-14 max-w-2xl">
          <span className="mb-4 block text-sm font-medium uppercase tracking-widest text-secondary">
            Nuestros servicios
          </span>

          <h2 className="text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
            {content.title}
          </h2>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted md:text-lg">
            {content.description}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:gap-16">
          {content.items.map((service) => (
            <ServiceCard key={service.title} {...service} />
          ))}
        </div>
      </div>
    </section>
  );
}
