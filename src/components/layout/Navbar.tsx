import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FiInstagram,
  FiFacebook,
  FiYoutube,
  FiMenu,
  FiX,
} from "react-icons/fi";
import { useSiteSettings } from "../../contexts/siteSettings";

export default function Navbar() {
  const { pathname } = useLocation();
  const { settings } = useSiteSettings();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { label: "Inicio", href: "/" },
    { label: "Nosotros", href: "/nosotros" },
    { label: "Servicios", href: "/servicios" },
    { label: "Trabajos", href: "/trabajos" },
    { label: "Galería", href: "/galeria" },
    { label: "Contacto", href: "/contacto" },
  ];

  const socialLinks = [
    {
      url: settings?.social?.instagram,
      label: "Instagram",
      Icon: FiInstagram,
    },
    {
      url: settings?.social?.facebook,
      label: "Facebook",
      Icon: FiFacebook,
    },
    {
      url: settings?.social?.youtube,
      label: "YouTube",
      Icon: FiYoutube,
    },
  ].filter((social) => social.url);

  return (
    <header className="fixed left-0 top-0 z-50 w-full border-b border-border bg-surface transition-colors duration-300">
      <nav className="mx-auto flex max-w-[1200px] items-center justify-between px-page py-3">
        {/* Logo */}
        <Link
          to="/#inicio"
          className="shrink-0"
          onClick={() => setMenuOpen(false)}
        >
          <img
            src="/images/logo.webp"
            alt="SBR Zonas Verdes"
            className="h-10 w-30 object-contain"
          />
        </Link>

        {/* Desktop navigation */}
        <div className="hidden items-center gap-10 md:flex">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;

            return (
              <Link
                key={link.label}
                to={link.href}
                aria-current={isActive ? "page" : undefined}
                className={`group relative py-1 text-lg font-semibold transition-colors duration-200 hover:text-[#1E5D32] ${
                  isActive ? "text-[#1E5D32]" : "text-text"
                }`}
              >
                {link.label}
                <span
                  className={`absolute bottom-0 left-0 h-[2.5px] bg-[#1E5D32] transition-all duration-300 group-hover:w-full ${
                    isActive ? "w-full" : "w-0"
                  }`}
                />
              </Link>
            );
          })}
        </div>

        {/* Desktop social links */}
        <div className="hidden items-center gap-6 md:flex">
          {socialLinks.map(({ url, label, Icon }) => (
            <a
              key={label}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              className="text-text transition-colors duration-200 hover:text-[#1E5D32]"
            >
              <Icon size={25} strokeWidth={1.7} />
            </a>
          ))}
        </div>

        {/* Mobile menu */}
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          className="text-primary transition-colors duration-200 md:hidden"
        >
          {menuOpen ? <FiX size={27} /> : <FiMenu size={27} />}
        </button>
      </nav>

      {/* Mobile navigation */}
      <div
        className={`grid overflow-hidden bg-surface transition-all duration-300 md:hidden ${
          menuOpen
            ? "grid-rows-[1fr] border-t border-border"
            : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col px-page py-5">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;

              return (
                <Link
                  key={link.label}
                  to={link.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`border-b py-4 text-base font-semibold transition-colors hover:text-[#1E5D32] ${
                    isActive
                      ? "border-[#1E5D32] text-[#1E5D32]"
                      : "border-border text-text"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}

            {/* Mobile social links */}
            {socialLinks.length > 0 && (
              <div className="mt-5 flex items-center gap-6">
                {socialLinks.map(({ url, label, Icon }) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="text-primary transition-colors hover:text-[#1E5D32]"
                  >
                    <Icon size={23} strokeWidth={1.7} />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}