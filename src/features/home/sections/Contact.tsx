
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  FiPhone,
  FiMail,
  FiMapPin,
  FiArrowUpRight,
  FiCheckCircle,
} from 'react-icons/fi';
import { useSiteSettings } from '../../../contexts/siteSettings';
import { useHomeContent } from '../../../contexts/homeContent';
import { getContactContent } from '../defaultContent';

interface ContactFormData {
  name: string;
  email: string;
  phone: string;
  service: string;
  message: string;
  privacy: boolean;
}

export default function Contact() {
  const [submitted, setSubmitted] = useState(false);
  const { settings } = useSiteSettings();
  const { content } = useHomeContent();
  const contact = getContactContent(content?.contact);

  const phone = settings?.phone?.trim();
  const email = settings?.email?.trim();
  const serviceArea = settings?.serviceArea?.trim();

  const phoneLink = phone?.replace(/[^\d+]/g, '');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormData>();

  const onSubmit = async (data: ContactFormData) => {
    console.log('Datos del formulario:', data);

    // Más adelante conectaremos este formulario con nuestra API.
    setSubmitted(true);
    reset();
  };

  return (
    <section
      id="contacto"
      className="mx-auto max-w-[1200px] px-page py-20 md:py-28"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-20">
        {/* Contact information */}
        <div className="flex flex-col">
          <div>
            <span className="mb-4 block text-sm font-semibold uppercase tracking-widest text-secondary">
              Contacto
            </span>

            <h2 className="text-3xl font-medium leading-tight tracking-tight text-primary md:text-4xl lg:text-5xl">
              {contact.title}
            </h2>

            <p className="mt-6 max-w-lg leading-relaxed text-muted">
              {contact.description}
            </p>
          </div>

          <div className="mt-12 space-y-7">
            {phone && (
              <a
                href={`tel:${phoneLink}`}
                className="group flex items-center gap-4"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary-light text-primary">
                  <FiPhone size={20} />
                </span>

                <span>
                  <span className="block text-sm text-muted">Teléfono</span>
                  <span className="font-medium text-text transition-colors group-hover:text-secondary">
                    {phone}
                  </span>
                </span>
              </a>
            )}

            {email && (
              <a
                href={`mailto:${email}`}
                className="group flex items-center gap-4"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary-light text-primary">
                  <FiMail size={20} />
                </span>

                <span>
                  <span className="block text-sm text-muted">Email</span>
                  <span className="font-medium text-text transition-colors group-hover:text-secondary">
                    {email}
                  </span>
                </span>
              </a>
            )}

            {serviceArea && (
              <div className="flex items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary-light text-primary">
                  <FiMapPin size={20} />
                </span>

                <span>
                  <span className="block text-sm text-muted">
                    Zona de trabajo
                  </span>
                  <span className="font-medium text-text">
                    {serviceArea}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Contact form */}
        <div className="rounded-2xl bg-surface p-6 shadow-sm md:p-9">
          <h3 className="mb-2 text-2xl font-semibold text-primary">
            Solicitar presupuesto
          </h3>

          <p className="mb-8 text-sm text-muted">
            Completá el formulario y contanos qué necesitás.
          </p>

          {submitted && (
            <div
              role="status"
              className="mb-6 flex items-center gap-2 rounded-lg bg-secondary-light p-4 text-sm text-primary"
            >
              <FiCheckCircle size={20} />
              Datos validados correctamente. El envío se habilitará al
              conectar el servicio de contacto.
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label
                htmlFor="name"
                className="mb-2 block text-sm font-medium text-text"
              >
                Nombre *
              </label>
              <input
                id="name"
                type="text"
                placeholder="Tu nombre"
                {...register('name', {
                  required: 'Ingresá tu nombre',
                  minLength: {
                    value: 2,
                    message: 'El nombre debe tener al menos 2 caracteres',
                  },
                })}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 text-text outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20"
              />
              {errors.name && (
                <p className="mt-1 text-sm text-error">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium text-text"
                >
                  Email *
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="tu@email.com"
                  {...register('email', {
                    required: 'Ingresá tu email',
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Ingresá un email válido',
                    },
                  })}
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-text outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-error">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-2 block text-sm font-medium text-text"
                >
                  Teléfono
                </label>
                <input
                  id="phone"
                  type="tel"
                  placeholder="Tu teléfono"
                  {...register('phone')}
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-text outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="service"
                className="mb-2 block text-sm font-medium text-text"
              >
                Servicio que necesitás *
              </label>
              <select
                id="service"
                {...register('service', {
                  required: 'Seleccioná un servicio',
                })}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 text-text outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                defaultValue=""
              >
                <option value="" disabled>
                  Seleccioná una opción
                </option>
                <option value="piscinas">Mantenimiento de piscinas</option>
                <option value="jardineria">Jardinería y zonas verdes</option>
                <option value="ambos">Ambos servicios</option>
                <option value="otro">Otro / Consulta general</option>
              </select>
              {errors.service && (
                <p className="mt-1 text-sm text-error">
                  {errors.service.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="message"
                className="mb-2 block text-sm font-medium text-text"
              >
                Mensaje *
              </label>
              <textarea
                id="message"
                rows={4}
                placeholder="Contanos qué necesitás..."
                {...register('message', {
                  required: 'Escribí un mensaje',
                  minLength: {
                    value: 10,
                    message: 'El mensaje debe tener al menos 10 caracteres',
                  },
                })}
                className="w-full resize-y rounded-lg border border-border bg-background px-4 py-3 text-text outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20"
              />
              {errors.message && (
                <p className="mt-1 text-sm text-error">
                  {errors.message.message}
                </p>
              )}
            </div>

            <div>
              <label className="flex items-start gap-3 text-sm text-muted">
                <input
                  type="checkbox"
                  {...register('privacy', {
                    required: 'Debés aceptar la política de privacidad',
                  })}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span>
                  He leído y acepto la política de privacidad. *
                </span>
              </label>
              {errors.privacy && (
                <p className="mt-1 text-sm text-error">
                  {errors.privacy.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-4 font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {contact.buttonText}
              <FiArrowUpRight size={20} />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
