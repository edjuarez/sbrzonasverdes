import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  FiBriefcase,
  FiCamera,
  FiExternalLink,
  FiFolder,
  FiGrid,
  FiImage,
  FiInfo,
  FiLink,
  FiLogOut,
  FiMail,
  FiMenu,
  FiSettings,
  FiStar,
  FiX,
} from "react-icons/fi";
import { useAdminAuth } from "../auth/adminAuth";
import { Spinner } from "../components/AdminUi";

const navItems = [
  { to: "/admin", label: "Resumen", icon: FiGrid, end: true },
  { to: "/admin/hero", label: "Hero", icon: FiImage },
  { to: "/admin/about", label: "Nosotros", icon: FiInfo },
  { to: "/admin/services", label: "Servicios", icon: FiBriefcase },
  { to: "/admin/projects", label: "Trabajos", icon: FiFolder },
  { to: "/admin/gallery", label: "Galería", icon: FiCamera },
  { to: "/admin/benefits", label: "Beneficios", icon: FiStar },
  { to: "/admin/contact", label: "Contacto", icon: FiMail },
  { to: "/admin/footer", label: "Footer", icon: FiLink },
  { to: "/admin/settings", label: "Configuración", icon: FiSettings },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const { user, expiresAt, logout } = useAdminAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);

    try {
      await logout();
      navigate("/admin/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const expiryLabel = expiresAt
    ? new Date(expiresAt * 1000).toLocaleDateString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : null;

  return (
    <div className="min-h-screen bg-background text-text lg:flex">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:hidden">
        <Link
          to="/admin"
          className="flex items-center gap-2"
          onClick={() => setMenuOpen(false)}
        >
          <img
            src="/images/logo.webp"
            alt="SBR Zonas Verdes"
            className="h-9 w-auto object-contain"
          />
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            Panel
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          className="rounded-lg border border-border p-2 text-primary"
        >
          {menuOpen ? <FiX size={22} /> : <FiMenu size={22} />}
        </button>
      </header>

      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-primary text-white transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <Link
            to="/admin"
            className="flex items-center gap-3"
            onClick={() => setMenuOpen(false)}
          >
            <img
              src="/images/logo-white.webp"
              alt="SBR Zonas Verdes"
              className="h-9 w-auto object-contain"
            />
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60">
              Admin
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Cerrar menú"
            className="rounded-lg p-1.5 text-white/70 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <FiX size={22} />
          </button>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3 py-2"
          aria-label="Navegación del panel"
        >
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-white/15 text-white"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <p className="text-[11px] uppercase tracking-wider text-white/50">
            Sesión de
          </p>
          <p className="mb-1 truncate text-sm font-semibold text-white">
            {user?.username}
          </p>
          {expiryLabel && (
            <p className="mb-3 text-[11px] text-white/50">
              Activa hasta {expiryLabel}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <FiExternalLink size={15} aria-hidden="true" />
              Ver sitio público
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-60"
            >
              {loggingOut ? (
                <Spinner size={15} />
              ) : (
                <FiLogOut size={15} aria-hidden="true" />
              )}
              {loggingOut ? "Cerrando sesión..." : "Cerrar sesión"}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-5xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
