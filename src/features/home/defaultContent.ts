import type {
  AboutContent,
  BenefitsContent,
  ContactContent,
  FooterContent,
  HeroContent,
  ServicesContent,
} from "./services/homeService";
import { normalizeBenefitIconId } from "./benefitIcons";

export const defaultBenefitsContent: BenefitsContent = {
  title: "Nos ocupamos de tus espacios para que vos los disfrutes.",
  description:
    "Cuidamos cada detalle de tu jardín y piscina con dedicación, experiencia y un trato cercano.",
  items: [
    {
      title: "Atención personalizada",
      description:
        "Nos adaptamos a las necesidades de cada cliente y de cada espacio.",
      icon: "FiCheckCircle",
    },
    {
      title: "Profesionalidad",
      description:
        "Trabajamos con responsabilidad, compromiso y atención al detalle.",
      icon: "FiCheckCircle",
    },
    {
      title: "Servicios integrales",
      description:
        "Piscinas y jardinería en un mismo lugar, para facilitarte las cosas.",
      icon: "FiCheckCircle",
    },
    {
      title: "Cercanía",
      description:
        "Ofrecemos nuestros servicios en Elche y localidades cercanas.",
      icon: "FiCheckCircle",
    },
  ],
};

export const defaultContactContent: ContactContent = {
  title: "Hablemos de tu proyecto.",
  description:
    "¿Necesitás ayuda con tu piscina o jardín? Contactanos y contanos qué estás buscando. Estaremos encantados de ayudarte.",
  buttonText: "Enviar consulta",
};

export const defaultFooterLinks: FooterContent["links"] = [
  { label: "Inicio", url: "/#inicio" },
  { label: "Nosotros", url: "/#nosotros" },
  { label: "Servicios", url: "/#servicios" },
  { label: "Trabajos realizados", url: "/#trabajos" },
  { label: "Contacto", url: "/#contacto" },
];

export const defaultFooterContent: FooterContent = {
  description:
    "Servicios de mantenimiento de piscinas, jardinería y zonas verdes en Elche y alrededores.",
  links: defaultFooterLinks,
};

export function normalizeHeroContent(
  stored?: Partial<HeroContent> | null,
): HeroContent {
  return {
    title: stored?.title ?? "",
    description: stored?.description ?? "",
    buttonText: stored?.buttonText?.trim() || "Contactanos",
    buttonLink: stored?.buttonLink ?? "",
    slides: Array.isArray(stored?.slides)
      ? stored.slides.filter(
          (slide): slide is { image: string; alt: string } =>
            Boolean(slide && typeof slide.image === "string" && slide.image),
        )
      : [],
  };
}

export function normalizeAboutContent(
  stored?: Partial<AboutContent> | null,
): AboutContent {
  return {
    title: stored?.title ?? "",
    description: stored?.description ?? "",
    image: stored?.image ?? null,
  };
}

export function normalizeServicesContent(
  stored?: Partial<ServicesContent> | null,
): ServicesContent {
  return {
    title: stored?.title ?? "",
    description: stored?.description ?? "",
    items: Array.isArray(stored?.items) ? stored.items : [],
    ...(stored?.images ? { images: stored.images } : {}),
  };
}

export function getBenefitsContent(
  stored?: Partial<BenefitsContent> | null,
): BenefitsContent {
  return {
    title: stored?.title?.trim() || defaultBenefitsContent.title,
    description:
      stored?.description?.trim() || defaultBenefitsContent.description,
    items: (stored?.items?.length
      ? stored.items
      : defaultBenefitsContent.items
    ).map((item) => ({
      ...item,
      icon: normalizeBenefitIconId(item.icon),
    })),
  };
}

export function getContactContent(
  stored?: Partial<ContactContent> | null,
): ContactContent {
  return {
    title: stored?.title?.trim() || defaultContactContent.title,
    description:
      stored?.description?.trim() || defaultContactContent.description,
    buttonText: stored?.buttonText?.trim() || defaultContactContent.buttonText,
  };
}

export function getFooterDescription(
  storedDescription?: string | null,
  serviceArea?: string | null,
) {
  return (
    storedDescription?.trim() ||
    `Servicios de mantenimiento de piscinas, jardinería y zonas verdes en ${
      serviceArea?.trim() || "Elche y alrededores"
    }.`
  );
}

export function getFooterContent(
  stored?: Partial<FooterContent> | null,
  serviceArea?: string | null,
): FooterContent {
  return {
    description: getFooterDescription(stored?.description, serviceArea),
    links: stored?.links?.length ? stored.links : defaultFooterLinks,
  };
}
