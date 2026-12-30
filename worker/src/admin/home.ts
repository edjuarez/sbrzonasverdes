import type { Env } from "../env";
import { HttpError, jsonResponse, readJsonBody } from "./http";
import { deleteUnreferencedKeys } from "./media-store";
import {
  arrayValue,
  asRecord,
  assertMediaExists,
  linkValue,
  mediaKey,
  optionalString,
  requiredString,
} from "./validation";

export const HOME_SECTIONS = [
  "hero",
  "about",
  "services",
  "benefits",
  "contact",
  "footer",
] as const;

const BENEFIT_ICONS = [
  "FiCheckCircle",
  "FiShield",
  "FiUserCheck",
  "FiClock",
  "FiAward",
  "FiFeather",
  "FiHeart",
  "FiTool",
] as const;

type BenefitIcon = (typeof BENEFIT_ICONS)[number];

export type EditableHomeSection = (typeof HOME_SECTIONS)[number];

interface HomeRow {
  content: string;
}

function isEditableSection(section: string): section is EditableHomeSection {
  return (HOME_SECTIONS as readonly string[]).includes(section);
}

function parseContent(section: string, content: string) {
  try {
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    throw new HttpError(500, `El contenido de ${section} está dañado`);
  }
}

async function readSection(env: Env, section: string) {
  const row = await env.DB.prepare(
    "SELECT content FROM home_content WHERE section = ?",
  )
    .bind(section)
    .first<HomeRow>();

  if (!row) {
    throw new HttpError(404, "Sección no encontrada");
  }

  return { raw: row.content, content: parseContent(section, row.content) };
}

export async function handleGetHome(env: Env) {
  const { results } = await env.DB.prepare(
    "SELECT section, content FROM home_content ORDER BY section",
  ).all<{ section: string; content: string }>();

  const home = Object.fromEntries(
    results.map((row) => [row.section, parseContent(row.section, row.content)]),
  );

  return jsonResponse(home);
}

export async function handleGetHomeSection(env: Env, section: string) {
  if (!isEditableSection(section)) {
    throw new HttpError(404, "Sección no encontrada");
  }

  const { content } = await readSection(env, section);
  return jsonResponse(content);
}

async function validateHero(value: unknown, env: Env) {
  const data = asRecord(value);
  const slides = arrayValue(data.slides, "Las imágenes del slider", 24);
  const normalizedSlides = [];

  for (let index = 0; index < slides.length; index += 1) {
    const slide = asRecord(slides[index], `La imagen ${index + 1}`);
    const image = mediaKey(slide.image, `La imagen ${index + 1}`) as string;
    await assertMediaExists(env, image, `La imagen ${index + 1}`);
    normalizedSlides.push({
      image,
      alt: optionalString(slide.alt, `El texto alternativo ${index + 1}`, 200),
    });
  }

  return {
    title: requiredString(data.title, "El título", 200),
    description: requiredString(data.description, "La descripción", 2000),
    buttonText: requiredString(data.buttonText, "El texto del botón", 80),
    buttonLink: linkValue(data.buttonLink, "El enlace del botón", {
      allowEmpty: true,
      allowContactSchemes: true,
    }),
    slides: normalizedSlides,
  };
}

async function validateAbout(value: unknown, env: Env) {
  const data = asRecord(value);
  const image = mediaKey(data.image, "La imagen", { allowEmpty: true });

  if (image) {
    await assertMediaExists(env, image, "La imagen");
  }

  return {
    title: requiredString(data.title, "El título", 200),
    description: requiredString(data.description, "La descripción", 3000),
    image,
  };
}

async function validateServices(value: unknown, env: Env) {
  const data = asRecord(value);
  const items = arrayValue(data.items, "Los servicios", 60);
  const normalizedItems = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = asRecord(items[index], `El servicio ${index + 1}`);
    const image = mediaKey(item.image, `La imagen del servicio ${index + 1}`) as string;
    await assertMediaExists(env, image, `La imagen del servicio ${index + 1}`);
    normalizedItems.push({
      title: requiredString(item.title, `El título del servicio ${index + 1}`, 150),
      description: requiredString(
        item.description,
        `La descripción del servicio ${index + 1}`,
        1000,
      ),
      image,
      imageAlt: requiredString(
        item.imageAlt,
        `El texto alternativo del servicio ${index + 1}`,
        200,
      ),
    });
  }

  return {
    title: requiredString(data.title, "El título", 200),
    description: requiredString(data.description, "La descripción", 2000),
    items: normalizedItems,
  };
}

function validateBenefitIcon(value: unknown, field: string): BenefitIcon {
  if (value === undefined || value === null) {
    return "FiCheckCircle";
  }

  if (typeof value !== "string") {
    throw new HttpError(400, `${field} inválido`);
  }

  const icon = value.trim();

  if (!icon) {
    return "FiCheckCircle";
  }

  if (!(BENEFIT_ICONS as readonly string[]).includes(icon)) {
    throw new HttpError(400, `${field} no es un icono válido`);
  }

  return icon as BenefitIcon;
}

function validateBenefits(value: unknown) {
  const data = asRecord(value);
  const items = arrayValue(data.items, "Los beneficios", 60).map((entry, index) => {
    const item = asRecord(entry, `El beneficio ${index + 1}`);
    return {
      title: requiredString(item.title, `El título del beneficio ${index + 1}`, 150),
      description: requiredString(
        item.description,
        `La descripción del beneficio ${index + 1}`,
        800,
      ),
      icon: validateBenefitIcon(
        item.icon,
        `El icono del beneficio ${index + 1}`,
      ),
    };
  });

  return {
    title: requiredString(data.title, "El título", 200),
    description: requiredString(data.description, "La descripción", 2000),
    items,
  };
}

function validateContact(value: unknown) {
  const data = asRecord(value);
  return {
    title: requiredString(data.title, "El título", 200),
    description: requiredString(data.description, "La descripción", 2000),
    buttonText: requiredString(data.buttonText, "El texto del botón", 80),
  };
}

function validateFooter(value: unknown) {
  const data = asRecord(value);
  const links = arrayValue(data.links, "Los enlaces", 30).map((entry, index) => {
    const link = asRecord(entry, `El enlace ${index + 1}`);
    return {
      label: requiredString(link.label, `El texto del enlace ${index + 1}`, 80),
      url: linkValue(link.url, `La URL del enlace ${index + 1}`, {
        allowEmpty: false,
        allowContactSchemes: true,
      }),
    };
  });

  return {
    description: requiredString(data.description, "La descripción", 1000),
    links,
  };
}

async function validateSection(
  section: EditableHomeSection,
  value: unknown,
  env: Env,
) {
  switch (section) {
    case "hero":
      return validateHero(value, env);
    case "about":
      return validateAbout(value, env);
    case "services":
      return validateServices(value, env);
    case "benefits":
      return validateBenefits(value);
    case "contact":
      return validateContact(value);
    case "footer":
      return validateFooter(value);
  }
}

function collectMediaKeys(value: unknown, keys = new Set<string>()) {
  if (typeof value === "string") {
    if (value.startsWith("home/") || value.startsWith("works/")) {
      keys.add(value);
    }
    return keys;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectMediaKeys(item, keys);
    }
    return keys;
  }

  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      collectMediaKeys(item, keys);
    }
  }

  return keys;
}

async function readExistingContent(env: Env, section: EditableHomeSection) {
  const row = await env.DB.prepare(
    "SELECT content FROM home_content WHERE section = ?",
  )
    .bind(section)
    .first<HomeRow>();

  return row ? parseContent(section, row.content) : {};
}

export async function updateHomeSection(
  env: Env,
  section: string,
  value: unknown,
) {
  if (!isEditableSection(section)) {
    throw new HttpError(404, "Sección no encontrada");
  }

  const existingContent = await readExistingContent(env, section);
  const validated = await validateSection(section, value, env);
  const merged = { ...existingContent, ...validated };

  await env.DB.prepare(
    `INSERT INTO home_content (section, content, updated_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(section) DO UPDATE SET
       content = excluded.content,
       updated_at = CURRENT_TIMESTAMP`,
  )
    .bind(section, JSON.stringify(merged))
    .run();

  const previousKeys = collectMediaKeys(existingContent);
  const nextKeys = collectMediaKeys(merged);
  const removedKeys = [...previousKeys].filter((key) => !nextKeys.has(key));

  if (removedKeys.length > 0) {
    await deleteUnreferencedKeys(env, removedKeys);
  }

  return jsonResponse(merged);
}

export async function handleUpdateHomeSection(
  request: Request,
  env: Env,
  section: string,
) {
  const body = await readJsonBody(request);
  return updateHomeSection(env, section, body);
}
