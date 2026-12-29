
import { Link } from 'react-router-dom';
import {
  FiInstagram,
  FiFacebook,
  FiMapPin,
  FiPhone,
  FiMail,
} from 'react-icons/fi';
import { useSiteSettings } from '../../contexts/SiteSettingsContext';

const currentYear = new Date().getFullYear();

export default function Footer() {
  const { settings } = useSiteSettings();
  const facebook = settings?.social?.facebook?.trim();
  const phone = settings?.phone?.trim();
  const email = settings?.email?.trim();
  const serviceArea = settings?.serviceArea?.trim();
  const instagram = settings?.social?.instagram?.trim();

  const phoneLink = phone?.replace(/[^\d+]/g, '');

  return (
    <footer className="bg-primary pt-16 text-white">
      <div className="mx-auto max-w-[1200px] px-page">
        <div className="grid grid-cols-1 gap-12 pb-14 md:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Brand */}
          <div className="lg:col-span-1">
            <Link to="/" aria-label="SBR Zonas Verdes - Inicio">
              <img
                src="/images/logo-white.webp"
                alt="SBR Zonas Verdes"
                className="mb-5 h-14 w-auto object-contain"
              />
            </Link>

            <p className="max-w-xs text-sm leading-relaxed text-white/70">
              Servicios de mantenimiento de piscinas, jardinería y zonas
              verdes en {serviceArea || 'Elche y alrededores'}.
            </p>
          </div>

          {/* Navigation */}
          <div>
            <h3 className="mb-5 text-lg font-semibold">Navegación</h3>

            <ul className="space-y-3 text-sm text-white/70">
              <li>
                <a href="/#inicio" className="transition-colors hover:text-white">
                  Inicio
                </a>
              </li>
              <li>
                <a href="/#nosotros" className="transition-colors hover:text-white">
                  Nosotros
                </a>
              </li>
              <li>
                <a href="/#servicios" className="transition-colors hover:text-white">
                  Servicios
                </a>
              </li>
              <li>
                <a href="/#trabajos" className="transition-colors hover:text-white">
                  Trabajos realizados
                </a>
              </li>
              <li>
                <a href="/#contacto" className="transition-colors hover:text-white">
                  Contacto
                </a>
              </li>
            </ul>
          </div>

          {/* Gallery */}
          <div>
            <h3 className="mb-5 text-lg font-semibold">Galería</h3>

            <ul className="space-y-3 text-sm text-white/70">
              <li>
                <Link to="/galeria" className="transition-colors hover:text-white">
                  Ver toda la galería
                </Link>
              </li>
              <li>
                <Link
                  to="/galeria/imagenes"
                  className="transition-colors hover:text-white"
                >
                  Imágenes
                </Link>
              </li>
              <li>
                <Link
                  to="/galeria/videos"
                  className="transition-colors hover:text-white"
                >
                  Videos
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="mb-5 text-lg font-semibold">Contacto</h3>

            <ul className="space-y-4 text-sm text-white/70">
              {serviceArea && (
                <li className="flex items-center gap-3">
                  <FiMapPin className="shrink-0" />
                  {serviceArea}
                </li>
              )}

              {phone && (
                <li>
                  <a
                    href={`tel:${phoneLink}`}
                    className="flex items-center gap-3 transition-colors hover:text-white"
                  >
                    <FiPhone className="shrink-0" />
                    {phone}
                  </a>
                </li>
              )}

              {email && (
                <li>
                  <a
                    href={`mailto:${email}`}
                    className="flex items-center gap-3 transition-colors hover:text-white"
                  >
                    <FiMail className="shrink-0" />
                    {email}
                  </a>
                </li>
              )}
            </ul>

            <div className="mt-6 flex flex-wrap gap-5">
              {instagram && (
                <a
                  href={instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="inline-flex items-center gap-2 text-sm font-medium transition-colors hover:text-secondary-light"
                >
                  <FiInstagram size={21} />
                  Instagram
                </a>
              )}

              {facebook && (
                <a
                  href={facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="inline-flex items-center gap-2 text-sm font-medium transition-colors hover:text-secondary-light"
                >
                  <FiFacebook size={21} />
                  Facebook
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-4 border-t border-white/15 py-6 text-xs text-white/60 md:flex-row md:items-center md:justify-between">
          <p>
            © {currentYear} {settings?.name || 'SBR Zonas Verdes'}. Todos los derechos reservados.
          </p>

          <div className="flex flex-wrap gap-5">
            <Link
              to="/politica-de-privacidad"
              className="transition-colors hover:text-white"
            >
              Política de privacidad
            </Link>

            <Link
              to="/aviso-legal"
              className="transition-colors hover:text-white"
            >
              Aviso legal
            </Link>

            <Link
              to="/politica-de-cookies"
              className="transition-colors hover:text-white"
            >
              Política de cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
