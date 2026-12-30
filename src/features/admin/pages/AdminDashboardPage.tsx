import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiBriefcase,
  FiCamera,
  FiFolder,
  FiImage,
  FiInfo,
  FiLink,
  FiMail,
  FiSettings,
  FiStar,
} from "react-icons/fi";
import { getErrorMessage, listAdminWorks } from "../api/adminApi";
import { useAdminAuth } from "../auth/adminAuth";
import { Alert, Spinner } from "../components/AdminUi";
import type { AdminWork } from "../types";

const sectionCards = [
  {
    to: "/admin/hero",
    title: "Hero",
    description: "Textos, botón principal y slider de portada.",
    icon: FiImage,
  },
  {
    to: "/admin/about",
    title: "Nosotros",
    description: "Título, descripción e imagen de presentación.",
    icon: FiInfo,
  },
  {
    to: "/admin/services",
    title: "Servicios",
    description: "Servicios dinámicos con imagen, título y descripción.",
    icon: FiBriefcase,
  },
  {
    to: "/admin/projects",
    title: "Trabajos",
    description: "Creá, publicá y administrá trabajos con imágenes y videos.",
    icon: FiFolder,
  },
  {
    to: "/admin/gallery",
    title: "Galería",
    description: "Imágenes y videos de la galería pública, con orden y publicación.",
    icon: FiCamera,
  },
  {
    to: "/admin/benefits",
    title: "Beneficios",
    description: "Título, descripción y motivos para elegirnos.",
    icon: FiStar,
  },
  {
    to: "/admin/contact",
    title: "Contacto",
    description: "Título, descripción y texto del botón del formulario.",
    icon: FiMail,
  },
  {
    to: "/admin/footer",
    title: "Footer",
    description: "Descripción y enlaces de navegación del pie de página.",
    icon: FiLink,
  },
  {
    to: "/admin/settings",
    title: "Configuración",
    description: "Datos de contacto, zona de servicio y redes sociales.",
    icon: FiSettings,
  },
];

export default function AdminDashboardPage() {
  const { user } = useAdminAuth();
  const [works, setWorks] = useState<AdminWork[] | null>(null);
  const [worksError, setWorksError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    listAdminWorks()
      .then((data) => {
        if (active) {
          setWorks(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setWorksError(
            getErrorMessage(error, "No se pudieron cargar los trabajos."),
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const publishedCount =
    works?.filter((work) => work.status === "published").length ?? 0;
  const draftCount =
    works?.filter((work) => work.status === "draft").length ?? 0;

  return (
    <div>
      <div className="mb-8">
        <p className="mb-2 text-sm font-medium text-secondary">
          Hola, {user?.username}
        </p>
        <h1 className="text-2xl font-medium tracking-tight text-primary sm:text-3xl">
          Panel de administración
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Administrá el contenido del sitio, los trabajos realizados y la
          configuración del negocio.
        </p>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Trabajos
          </p>
          <div className="mt-2 flex min-h-9 items-center">
            {works === null && !worksError ? (
              <Spinner size={20} />
            ) : (
              <p className="text-2xl font-medium text-primary">
                {works ? works.length : "—"}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Publicados
          </p>
          <p className="mt-2 min-h-9 text-2xl font-medium text-success">
            {works ? publishedCount : "—"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Borradores
          </p>
          <p className="mt-2 min-h-9 text-2xl font-medium text-muted">
            {works ? draftCount : "—"}
          </p>
        </div>
      </div>

      {worksError && (
        <div className="mb-6">
          <Alert tone="error">{worksError}</Alert>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {sectionCards.map(({ to, title, description, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex items-start gap-4 rounded-xl border border-border bg-surface p-5 transition-colors hover:border-secondary/60 hover:bg-secondary-light/20"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary-light text-primary">
              <Icon size={20} aria-hidden="true" />
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold text-primary">{title}</span>
                <FiArrowRight
                  size={17}
                  className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">
                {description}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
