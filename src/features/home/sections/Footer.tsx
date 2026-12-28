
import { Link } from 'react-router-dom';
import {
  FiInstagram,
  FiArrowUpRight,
  FiMapPin,
  FiPhone,
  FiMail,
} from 'react-icons/fi';

const currentYear = new Date().getFullYear();

const contactDetails = {
  phone: '+34 XXX XXX XXX',
  email: 'info@tudominio.com',
  instagram: 'https://www.instagram.com/',
};

export default function Footer() {
  return (
    <footer className="bg-primary px-6 pt-16 text-white lg:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-12 pb-14 md:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Brand */}
          <div className="lg:col-span-1">
            <Link to="/" aria-label="SBR Zonas Verdes - Inicio">
              <img
                src="/images/logo/logo-white.svg"
                alt="SBR Zonas Verdes"
                className="mb-5 h-14 w-auto object-contain"
              />
            </Link>

            <p className="max-w-xs text-sm leading-relaxed text-white/70">
              Servicios de mantenimiento de piscinas, jardinería y zonas
              verdes en Elche y alrededores.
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
              <li className="flex items-center gap-3">
                <FiMapPin className="shrink-0" />
                Elche y alrededores
              </li>

              <li>
                <a
                  href={`tel:${contactDetails.phone.replace(/\s/g, '')}`}
                  className="flex items-center gap-3 transition-colors hover:text-white"
                >
                  <FiPhone className="shrink-0" />
                  {contactDetails.phone}
                </a>
              </li>

              <li>
                <a
                  href={`mailto:${contactDetails.email}`}
                  className="flex items-center gap-3 transition-colors hover:text-white"
                >
                  <FiMail className="shrink-0" />
                  {contactDetails.email}
                </a>
              </li>
            </ul>

            <a
              href={contactDetails.instagram}
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="mt-6 inline-flex items-center gap-2 text-sm font-medium transition-colors hover:text-secondary-light"
            >
              <FiInstagram size={21} />
              Seguinos en Instagram
              <FiArrowUpRight size={16} />
            </a>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-4 border-t border-white/15 py-6 text-xs text-white/60 md:flex-row md:items-center md:justify-between">
          <p>
            © {currentYear} SBR Zonas Verdes. Todos los derechos reservados.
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
