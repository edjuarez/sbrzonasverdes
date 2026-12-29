
import { Link } from "react-router-dom";
import { FiArrowUpRight } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import { useSiteSettings } from "../../contexts/SiteSettingsContext";

interface CallToActionBannerProps {
  title?: string;
  description?: string;
}

export default function CallToActionBanner({
  title = "¿Listo para disfrutar de tu espacio?",
  description = "Dejanos el mantenimiento de tu piscina y jardín. Nos ocupamos de todo para que vos solo tengas que disfrutarlo.",
}: CallToActionBannerProps) {
  const { settings } = useSiteSettings();

  const whatsappNumber = settings?.whatsapp?.replace(/\D/g, "");
  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}`
    : null;

  return (
    <section className="mx-auto my-20 max-w-7xl px-page">
      <div className="relative overflow-hidden rounded-3xl bg-accent px-8 py-12 sm:px-12 sm:py-14 lg:px-16 lg:py-16">
        <div className="relative z-10 flex flex-col justify-between gap-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {title}
            </h2>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/95 sm:text-lg">
              {description}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            <Link
              to="/contacto"
              className="inline-flex items-center justify-center gap-3 rounded-xl bg-white px-7 py-4 text-sm font-semibold text-primary transition-all duration-200 hover:bg-primary hover:text-white"
            >
              Contactanos
              <FiArrowUpRight size={20} />
            </Link>

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-3 rounded-xl border-2 border-white px-7 py-4 text-sm font-semibold text-white transition-all duration-200 hover:bg-white hover:text-primary"
              >
                <FaWhatsapp size={21} />
                WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
