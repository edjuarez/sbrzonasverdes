import { isAllowedOrigin, withCors } from "../cors";
import type { Env } from "../env";
import { handleAuthConfig, handleLogin, handleLogout, handleSession, requireAdminSession } from "./auth";
import {
  handleCreateContentSection,
  handleDeleteContentSection,
  handleGetAdminContentSections,
  handleUpdateContentSection,
} from "./content-sections";
import {
  handleDeleteGalleryItem,
  handleGetAdminGallery,
  handleGetAdminGalleryItemMedia,
  handleReorderGalleryItems,
  handleUpdateGalleryItem,
  handleUpdateGallerySettings,
  handleUploadGalleryItem,
} from "./gallery";
import {
  handleGetHome,
  handleGetHomeSection,
  handleUpdateHomeSection,
} from "./home";
import {
  HttpError,
  getOrigin,
  jsonResponse,
} from "./http";
import {
  handleAdminMediaPreview,
  handleAdminMediaPreviewByKey,
  handleAdminMediaUpload,
  handleCleanupMedia,
} from "./media";
import { handleGetSettings, handleUpdateSettings } from "./settings";
import {
  handleCreateWork,
  handleDeleteWork,
  handleDeleteWorkMedia,
  handleGetWork,
  handleListWorks,
  handleReorderWorkMedia,
  handleReplaceWorkMedia,
  handleUpdateWork,
  handleUpdateWorkMedia,
  handleUploadWorkMedia,
} from "./works";

const ADMIN_PREFIX = "/api/admin";

function decodeSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new HttpError(400, "Ruta inválida");
  }
}

function adminCors(response: Response, request: Request) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");

  const wrapped = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });

  return withCors(wrapped, getOrigin(request), {
    credentials: true,
    methods: "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    allowHeaders: "Content-Type, X-CSRF-Token",
  });
}

async function dispatch(
  request: Request,
  env: Env,
  url: URL,
): Promise<Response> {
  const method = request.method;
  const origin = url.origin;
  const path = url.pathname;

  if (path === `${ADMIN_PREFIX}/auth-config`) {
    if (method !== "GET") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleAuthConfig(request, env);
  }

  if (path === `${ADMIN_PREFIX}/login`) {
    if (method !== "POST") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleLogin(request, env);
  }

  const unsafe = method !== "GET" && method !== "HEAD";
  const session = await requireAdminSession(request, env, unsafe);

  if (path === `${ADMIN_PREFIX}/session`) {
    if (method !== "GET") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleSession(session);
  }

  if (path === `${ADMIN_PREFIX}/logout`) {
    if (method !== "POST") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleLogout(request, env, session);
  }

  if (path === `${ADMIN_PREFIX}/home`) {
    if (method !== "GET") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleGetHome(env);
  }

  const homeMatch = path.match(/^\/api\/admin\/home\/([^/]+)$/);

  if (homeMatch) {
    const section = decodeSegment(homeMatch[1]);

    if (method === "GET") {
      return handleGetHomeSection(env, section);
    }

    if (method === "PUT") {
      return handleUpdateHomeSection(request, env, section);
    }

    throw new HttpError(405, "Método no permitido");
  }

  if (path === `${ADMIN_PREFIX}/content-sections`) {
    if (method === "GET") {
      return handleGetAdminContentSections(env, origin, url);
    }

    if (method === "POST") {
      return handleCreateContentSection(request, env, origin);
    }

    throw new HttpError(405, "Método no permitido");
  }

  const contentSectionMatch = path.match(
    /^\/api\/admin\/content-sections\/([^/]+)$/,
  );

  if (contentSectionMatch) {
    const sectionId = decodeSegment(contentSectionMatch[1]);

    if (method === "PATCH") {
      return handleUpdateContentSection(request, env, origin, sectionId);
    }

    if (method === "DELETE") {
      return handleDeleteContentSection(env, sectionId);
    }

    throw new HttpError(405, "Método no permitido");
  }

  if (path === `${ADMIN_PREFIX}/gallery`) {
    if (method !== "GET") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleGetAdminGallery(env, origin);
  }

  if (path === `${ADMIN_PREFIX}/gallery/settings`) {
    if (method !== "PUT") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleUpdateGallerySettings(request, env);
  }

  if (path === `${ADMIN_PREFIX}/gallery/items`) {
    if (method !== "POST") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleUploadGalleryItem(request, env, origin, url);
  }

  if (path === `${ADMIN_PREFIX}/gallery/items/order`) {
    if (method !== "PUT") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleReorderGalleryItems(request, env, origin);
  }

  const galleryItemMediaMatch = path.match(
    /^\/api\/admin\/gallery\/items\/([^/]+)\/media$/,
  );

  if (galleryItemMediaMatch) {
    if (method !== "GET") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleGetAdminGalleryItemMedia(
      request,
      env,
      decodeSegment(galleryItemMediaMatch[1]),
    );
  }

  const galleryItemMatch = path.match(
    /^\/api\/admin\/gallery\/items\/([^/]+)$/,
  );

  if (galleryItemMatch) {
    const itemId = decodeSegment(galleryItemMatch[1]);

    if (method === "PATCH") {
      return handleUpdateGalleryItem(request, env, origin, itemId);
    }

    if (method === "DELETE") {
      return handleDeleteGalleryItem(env, itemId);
    }

    throw new HttpError(405, "Método no permitido");
  }

  if (path === `${ADMIN_PREFIX}/settings`) {
    if (method === "GET") {
      return handleGetSettings(env);
    }

    if (method === "PUT") {
      return handleUpdateSettings(request, env);
    }

    throw new HttpError(405, "Método no permitido");
  }

  if (path === `${ADMIN_PREFIX}/works`) {
    if (method === "GET") {
      return handleListWorks(env, origin);
    }

    if (method === "POST") {
      return handleCreateWork(request, env, origin);
    }

    throw new HttpError(405, "Método no permitido");
  }

  if (path === `${ADMIN_PREFIX}/media`) {
    if (method === "GET") {
      return handleAdminMediaPreviewByKey(
        env,
        url.searchParams.get("key") ?? "",
      );
    }

    if (method === "POST") {
      return handleAdminMediaUpload(request, env, url);
    }

    throw new HttpError(405, "Método no permitido");
  }

  if (path === `${ADMIN_PREFIX}/media/cleanup`) {
    if (method !== "POST") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleCleanupMedia(request, env);
  }

  const adminMediaMatch = path.match(/^\/api\/admin\/media\/([^/]+)$/);

  if (adminMediaMatch) {
    if (method !== "GET") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleAdminMediaPreview(env, decodeSegment(adminMediaMatch[1]));
  }

  const workMatch = path.match(/^\/api\/admin\/works\/([^/]+)$/);

  if (workMatch) {
    const workId = decodeSegment(workMatch[1]);

    if (method === "GET") {
      return handleGetWork(env, origin, workId);
    }

    if (method === "PATCH") {
      return handleUpdateWork(request, env, origin, workId);
    }

    if (method === "DELETE") {
      return handleDeleteWork(env, workId);
    }

    throw new HttpError(405, "Método no permitido");
  }

  const workMediaOrderMatch = path.match(
    /^\/api\/admin\/works\/([^/]+)\/media\/order$/,
  );

  if (workMediaOrderMatch) {
    if (method !== "PUT") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleReorderWorkMedia(
      request,
      env,
      origin,
      decodeSegment(workMediaOrderMatch[1]),
    );
  }

  const workMediaMatch = path.match(/^\/api\/admin\/works\/([^/]+)\/media$/);

  if (workMediaMatch) {
    if (method !== "POST") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleUploadWorkMedia(
      request,
      env,
      origin,
      decodeSegment(workMediaMatch[1]),
    );
  }

  const workMediaReplaceMatch = path.match(
    /^\/api\/admin\/works\/([^/]+)\/media\/([^/]+)\/replace$/,
  );

  if (workMediaReplaceMatch) {
    if (method !== "POST") {
      throw new HttpError(405, "Método no permitido");
    }
    return handleReplaceWorkMedia(
      request,
      env,
      origin,
      decodeSegment(workMediaReplaceMatch[1]),
      decodeSegment(workMediaReplaceMatch[2]),
    );
  }

  const workMediaItemMatch = path.match(
    /^\/api\/admin\/works\/([^/]+)\/media\/([^/]+)$/,
  );

  if (workMediaItemMatch) {
    const workId = decodeSegment(workMediaItemMatch[1]);
    const mediaId = decodeSegment(workMediaItemMatch[2]);

    if (method === "PATCH") {
      return handleUpdateWorkMedia(request, env, origin, workId, mediaId);
    }

    if (method === "DELETE") {
      return handleDeleteWorkMedia(env, origin, workId, mediaId);
    }

    throw new HttpError(405, "Método no permitido");
  }

  throw new HttpError(404, "Recurso no encontrado");
}

export async function handleAdminRequest(
  request: Request,
  env: Env,
  url: URL,
): Promise<Response | null> {
  if (url.pathname !== ADMIN_PREFIX && !url.pathname.startsWith(`${ADMIN_PREFIX}/`)) {
    return null;
  }

  const origin = getOrigin(request);

  if (origin && !isAllowedOrigin(origin)) {
    return adminCors(
      jsonResponse({ error: "Origen no permitido" }, 403),
      request,
    );
  }

  if (request.method === "OPTIONS") {
    if (!isAllowedOrigin(origin)) {
      return adminCors(new Response(null, { status: 403 }), request);
    }

    return adminCors(new Response(null, { status: 204 }), request);
  }

  const unsafe = !["GET", "HEAD", "OPTIONS"].includes(request.method);

  if (unsafe && !isAllowedOrigin(origin)) {
    return adminCors(
      jsonResponse({ error: "Origen no permitido" }, 403),
      request,
    );
  }

  try {
    return adminCors(await dispatch(request, env, url), request);
  } catch (error) {
    if (error instanceof HttpError) {
      return adminCors(
        jsonResponse({ error: error.message }, error.status, error.headers),
        request,
      );
    }

    console.error(
      "Admin API error:",
      error instanceof Error ? error.message : "unknown error",
    );

    return adminCors(
      jsonResponse({ error: "Error interno del servidor" }, 500),
      request,
    );
  }
}
