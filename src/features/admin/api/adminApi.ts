import { apiUrl } from "../../../services/api";
import type {
  AdminAuthConfig,
  AdminContentSection,
  AdminContentSectionInput,
  AdminContentSectionPatch,
  AdminContentSectionsPage,
  AdminGalleryContent,
  AdminGalleryItem,
  AdminHomeContent,
  AdminSessionResponse,
  AdminSettings,
  AdminSettingsInput,
  AdminWork,
  AdminWorkStatus,
  EditableHomeSection,
  HomeMediaUploadResponse,
} from "../types";

export class ApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status = 0, retryAfterSeconds?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

let csrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function getErrorMessage(
  error: unknown,
  fallback = "Ocurrió un error inesperado.",
) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === "string" && error) {
    return error;
  }

  return fallback;
}

function formatWait(seconds: number) {
  if (seconds >= 60) {
    return `${Math.ceil(seconds / 60)} min`;
  }

  return `${Math.max(1, Math.round(seconds))} s`;
}

function isRawBody(body: unknown): body is BodyInit {
  return (
    body instanceof Blob ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    typeof body === "string" ||
    body instanceof ReadableStream
  );
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: HeadersInit;
  keepalive?: boolean;
  skipUnauthorizedHandler?: boolean;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;

  if (options.body !== undefined) {
    if (isRawBody(options.body)) {
      body = options.body;

      if (
        options.body instanceof Blob &&
        options.body.type &&
        !headers.has("Content-Type")
      ) {
        headers.set("Content-Type", options.body.type);
      }
    } else {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.body);
    }
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method) && csrfToken) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  let response: Response;

  try {
    response = await fetch(apiUrl(path), {
      method,
      headers,
      body,
      credentials: "include",
      keepalive: options.keepalive,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(
      "No se pudo conectar con el servidor. Intentá nuevamente.",
    );
  }

  if (response.status === 401 && !options.skipUnauthorizedHandler) {
    unauthorizedHandler?.();
  }

  const text =
    response.status === 204 ? "" : await response.text();
  let data: unknown = null;

  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const payload = data as { error?: unknown } | null;
    let message =
      payload && typeof payload.error === "string"
        ? payload.error
        : `Error ${response.status}. Intentá nuevamente.`;
    const retryHeader = response.headers.get("Retry-After");
    const retryAfterSeconds = retryHeader
      ? Number(retryHeader) || undefined
      : undefined;

    if (response.status === 429 && retryAfterSeconds) {
      message = `${message} Reintentá en ${formatWait(retryAfterSeconds)}.`;
    }

    throw new ApiError(message, response.status, retryAfterSeconds);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (data === null) {
    throw new ApiError(
      "La API devolvió una respuesta inválida. Verificá que la URL de la API apunte al Worker.",
      response.status,
    );
  }

  return data as T;
}

export function getAdminAuthConfig() {
  return request<AdminAuthConfig>("/api/admin/auth-config", {
    skipUnauthorizedHandler: true,
  });
}

export function loginAdmin(username: string, verifier: string) {
  return request<AdminSessionResponse>("/api/admin/login", {
    method: "POST",
    body: { username, verifier },
    skipUnauthorizedHandler: true,
  });
}

export function getAdminSession() {
  return request<AdminSessionResponse>("/api/admin/session");
}

export function logoutAdmin() {
  return request<void>("/api/admin/logout", { method: "POST" });
}

export function getAdminHomeSection<K extends EditableHomeSection>(section: K) {
  return request<AdminHomeContent[K]>(`/api/admin/home/${section}`);
}

export function updateAdminHomeSection<K extends EditableHomeSection>(
  section: K,
  data: AdminHomeContent[K],
) {
  return request<AdminHomeContent[K]>(`/api/admin/home/${section}`, {
    method: "PUT",
    body: data,
  });
}

export function uploadHomeMedia(
  section: "hero" | "about" | "services",
  file: File,
) {
  return request<HomeMediaUploadResponse>(
    `/api/admin/media?scope=home&section=${section}`,
    {
      method: "POST",
      body: file,
    },
  );
}

export function cleanupAdminMedia(keys: string[], keepalive = false) {
  if (keys.length === 0) {
    return Promise.resolve({ deleted: [] as string[] });
  }

  return request<{ deleted: string[] }>("/api/admin/media/cleanup", {
    method: "POST",
    body: { keys },
    keepalive,
    skipUnauthorizedHandler: keepalive,
  });
}

export function getAdminSettings() {
  return request<AdminSettings>("/api/admin/settings");
}

export function updateAdminSettings(settings: AdminSettingsInput) {
  return request<AdminSettings>("/api/admin/settings", {
    method: "PUT",
    body: settings,
  });
}

export function listAdminWorks() {
  return request<AdminWork[]>("/api/admin/works");
}

export function createAdminWork(input: {
  title: string;
  description?: string;
  status?: AdminWorkStatus;
}) {
  return request<AdminWork>("/api/admin/works", {
    method: "POST",
    body: input,
  });
}

export function updateAdminWork(
  workId: string,
  patch: {
    title?: string;
    description?: string;
    status?: AdminWorkStatus;
  },
) {
  return request<AdminWork>(`/api/admin/works/${encodeURIComponent(workId)}`, {
    method: "PATCH",
    body: patch,
  });
}

export function deleteAdminWork(workId: string) {
  return request<void>(`/api/admin/works/${encodeURIComponent(workId)}`, {
    method: "DELETE",
  });
}

export function uploadAdminWorkMedia(workId: string, file: File) {
  return request<AdminWork>(
    `/api/admin/works/${encodeURIComponent(workId)}/media`,
    {
      method: "POST",
      body: file,
    },
  );
}

export function replaceAdminWorkMedia(
  workId: string,
  mediaId: string,
  file: File,
) {
  return request<AdminWork>(
    `/api/admin/works/${encodeURIComponent(workId)}/media/${encodeURIComponent(mediaId)}/replace`,
    {
      method: "POST",
      body: file,
    },
  );
}

export function updateAdminWorkMediaAlt(
  workId: string,
  mediaId: string,
  altText: string,
) {
  return request<AdminWork>(
    `/api/admin/works/${encodeURIComponent(workId)}/media/${encodeURIComponent(mediaId)}`,
    {
      method: "PATCH",
      body: { altText },
    },
  );
}

export function deleteAdminWorkMedia(workId: string, mediaId: string) {
  return request<AdminWork>(
    `/api/admin/works/${encodeURIComponent(workId)}/media/${encodeURIComponent(mediaId)}`,
    { method: "DELETE" },
  );
}

export function getAdminContentSections(pageKey: string) {
  return request<AdminContentSectionsPage>(
    `/api/admin/content-sections?page=${encodeURIComponent(pageKey)}`,
  );
}

export function createAdminContentSection(input: AdminContentSectionInput) {
  return request<AdminContentSection>("/api/admin/content-sections", {
    method: "POST",
    body: input,
  });
}

export function updateAdminContentSection(
  sectionId: string,
  patch: AdminContentSectionPatch,
) {
  return request<AdminContentSection>(
    `/api/admin/content-sections/${encodeURIComponent(sectionId)}`,
    {
      method: "PATCH",
      body: patch,
    },
  );
}

export function deleteAdminContentSection(sectionId: string) {
  return request<void>(
    `/api/admin/content-sections/${encodeURIComponent(sectionId)}`,
    { method: "DELETE" },
  );
}

export function uploadAdminContentSectionImage(pageKey: string, file: File) {
  return request<HomeMediaUploadResponse>(
    `/api/admin/media?scope=sections&page=${encodeURIComponent(pageKey)}`,
    {
      method: "POST",
      body: file,
    },
  );
}

export function getAdminContentSectionMediaUrl(key: string) {
  return apiUrl(`/api/admin/media?key=${encodeURIComponent(key)}`);
}

export function getAdminGallery() {
  return request<AdminGalleryContent>("/api/admin/gallery");
}

export function updateAdminGallerySettings(input: {
  title: string;
  description: string;
}) {
  return request<{ title: string; description: string }>(
    "/api/admin/gallery/settings",
    {
      method: "PUT",
      body: input,
    },
  );
}

export function uploadAdminGalleryItem(file: File, title: string) {
  const query = new URLSearchParams({ title }).toString();
  return request<AdminGalleryItem>(`/api/admin/gallery/items?${query}`, {
    method: "POST",
    body: file,
  });
}

export function updateAdminGalleryItem(
  itemId: string,
  patch: {
    title?: string;
    description?: string;
    status?: AdminWorkStatus;
  },
) {
  return request<AdminGalleryItem>(
    `/api/admin/gallery/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      body: patch,
    },
  );
}

export function deleteAdminGalleryItem(itemId: string) {
  return request<void>(
    `/api/admin/gallery/items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" },
  );
}

export function reorderAdminGalleryItems(itemIds: string[]) {
  return request<AdminGalleryContent>("/api/admin/gallery/items/order", {
    method: "PUT",
    body: { itemIds },
  });
}

export function reorderAdminWorkMedia(workId: string, mediaIds: string[]) {
  return request<AdminWork>(
    `/api/admin/works/${encodeURIComponent(workId)}/media/order`,
    {
      method: "PUT",
      body: { mediaIds },
    },
  );
}
