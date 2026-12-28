
import { useEffect, useState } from 'react';
import { FiInstagram, FiMenu, FiX } from 'react-icons/fi';

const navLinks = [
  { label: 'Inicio', href: '#inicio' },
  { label: 'Nosotros', href: '#nosotros' },
  { label: 'Servicios', href: '#servicios' },
  { label: 'Trabajos', href: '#trabajos' },
  { label: 'Contacto', href: '#contacto' },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const linkColor = scrolled
    ? 'text-text hover:text-secondary'
    : 'text-surface hover:text-secondary';

  return (
    <header
      className={`fixed left-0 top-0 z-50 w-full border-b transition-all duration-300 ${
        scrolled
          ? 'border-border bg-surface'
          : 'border-transparent bg-transparent'
      }`}
    >
      <nav
        className={`mx-auto flex max-w-7xl items-center justify-between px-6 transition-all duration-300 lg:px-10 ${
          scrolled ? 'py-2' : 'py-5'
        }`}
      >

        {/* Logo */}
        <a
        href="#inicio"
        className="shrink-0"
        onClick={() => setMenuOpen(false)}
        >
        <img
            src={scrolled ? '/images/logo-dark.webp' : '/images/logo.webp'}
            alt="SBR Zonas Verdes"
            className={`w-auto object-contain transition-all duration-300 ${
            scrolled ? 'h-10' : 'h-12'
            }`}
        />
        </a>

        {/* Desktop navigation */}
        <div className="hidden items-center gap-10 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`text-lg font-semibold transition-colors duration-200 ${linkColor}`}
            >
              {link.label}
            </a>
          ))}
        </div>

        {/* Instagram */}
        <a
          href="https://www.instagram.com/TU_USUARIO"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram"
          className={`hidden transition-colors duration-200 hover:text-secondary md:block ${
            scrolled ? 'text-text' : 'text-surface'
          }`}
        >
          <FiInstagram size={25} strokeWidth={1.7} />
        </a>

        {/* Mobile menu */}
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          className={`transition-colors duration-200 md:hidden ${
            scrolled || menuOpen ? 'text-primary' : 'text-surface'
          }`}
        >
          {menuOpen ? <FiX size={27} /> : <FiMenu size={27} />}
        </button>
      </nav>

      {/* Mobile navigation */}
      <div
        className={`grid overflow-hidden bg-surface transition-all duration-300 md:hidden ${
          menuOpen
            ? 'grid-rows-[1fr] border-t border-border'
            : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col px-6 py-5">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="border-b border-border py-4 text-base font-semibold text-text transition-colors hover:text-secondary"
              >
                {link.label}
              </a>
            ))}

            <a
              href="https://www.instagram.com/TU_USUARIO"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="mt-5 w-fit text-primary transition-colors hover:text-secondary"
            >
              <FiInstagram size={23} />
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
