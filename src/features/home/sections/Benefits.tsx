import {
  FiUserCheck,
  FiShield,
  FiLayers,
  FiMapPin,
} from 'react-icons/fi';
import { useHomeContent } from '../../../contexts/homeContent';
import { getBenefitsContent } from '../defaultContent';

const benefitIcons = [FiUserCheck, FiShield, FiLayers, FiMapPin];

export default function Benefits() {
  const { content } = useHomeContent();
  const benefits = getBenefitsContent(content?.benefits);

  return (
    <section className="bg-primary px-6 py-20 text-surface lg:px-10 lg:py-28">
      <div className="mx-auto max-w-[1200px] px-page">
        {/* Heading and worker image */}
        <div className="mb-20 grid grid-cols-1 items-center gap-10 md:grid-cols-[1.3fr_0.7fr] lg:mb-24">
          <div className="max-w-3xl">
            <span className="mb-5 block text-sm font-medium uppercase tracking-[0.15em] text-secondary-light">
              ¿Por qué elegirnos?
            </span>

            <h2 className="text-3xl font-medium leading-tight tracking-tight md:text-4xl lg:text-5xl">
              {benefits.title}
            </h2>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-surface/75">
              {benefits.description}
            </p>
          </div>

          {/* Worker silhouette */}
          <div className="flex min-h-52 items-center justify-center md:min-h-64">
            <img
              src="/images/benefits/worker.webp"
              alt="Trabajador realizando tareas de mantenimiento"
              className="h-52 w-auto max-w-full object-contain md:h-64"
            />
          </div>
        </div>

        {/* Benefits */}
        <div className="grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.items.map((benefit, index) => {
            const Icon = benefitIcons[index % benefitIcons.length];

            return (
              <article
                key={`${benefit.title}-${index}`}
                className="border-t border-surface/20 pt-6"
              >
                <div className="mb-7 flex items-center justify-between">
                  <Icon
                    size={27}
                    strokeWidth={1.4}
                    className="text-secondary-light"
                  />

                  <span className="text-sm text-surface/45">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <h3 className="mb-3 text-xl font-medium">
                  {benefit.title}
                </h3>

                <p className="max-w-xs text-sm leading-relaxed text-surface/70">
                  {benefit.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
