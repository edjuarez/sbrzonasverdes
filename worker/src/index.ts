import { HttpError } from "./admin/http";
import { handleAdminRequest } from "./admin/router";
import type { Env } from "./env";
import {
  handleGetPublicGallery,
  handleGetPublicGalleryMedia,
} from "./gallery";

interface WorkRow {
  id: string;
  title: string;
  description: string;
  position: number;
  created_at: string;
}

interface WorkMediaRow {
  id: string;
  work_id: string;
  media_type: string;
  alt_text: string | null;
  position: number;
}

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://914173b7.sbr-zonas-verdes.pages.dev",
  "https://sbr-zonas-verdes.pages.dev",
  "https://408e927d.sbr-zonas-verdes.pages.dev",
  "https://84bc5ee1.sbr-zonas-verdes.pages.dev",
  "https://154a0e79.sbr-zonas-verdes.pages.dev"
];

function addCorsHeaders(response: Response, origin: string | null) {
  const headers = new Headers(response.headers);

  if (origin && allowedOrigins.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  headers.set("Vary", "Origin");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const adminResponse = await handleAdminRequest(request, env, url);

    if (adminResponse) {
      return adminResponse;
    }

    if (request.method === "OPTIONS") {
      return addCorsHeaders(
        new Response(null, { status: 204 }),
        origin,
      );
    }

    // HEALTH CHECK
    if (url.pathname === "/api/health" && request.method === "GET") {
      return addCorsHeaders(
        Response.json({
          status: "ok",
          service: "sbr-zonas-verdes-api",
        }),
        origin,
      );
    }

    // GET ALL HOME CONTENT
    if (url.pathname === "/api/home" && request.method === "GET") {
      try {
        const { results } = await env.DB
          .prepare(
            `SELECT section, content
             FROM home_content`,
          )
          .all<{ section: string; content: string }>();

        const homeContent = Object.fromEntries(
          results.map((item) => [
            item.section,
            JSON.parse(item.content),
          ]),
        );

        return addCorsHeaders(
          Response.json(homeContent),
          origin,
        );
      } catch (error) {
        console.error("Error fetching home content:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch home content" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    // GET ONE HOME SECTION
    const homeMatch = url.pathname.match(/^\/api\/home\/([^/]+)$/);

    if (homeMatch?.[1] && request.method === "GET") {
      try {
        const section = homeMatch[1];

        const result = await env.DB
          .prepare(
            `SELECT content
             FROM home_content
             WHERE section = ?`,
          )
          .bind(section)
          .first<{ content: string }>();

        if (!result) {
          return addCorsHeaders(
            Response.json(
              { error: "Section not found" },
              { status: 404 },
            ),
            origin,
          );
        }

        return addCorsHeaders(
          Response.json(JSON.parse(result.content)),
          origin,
        );
      } catch (error) {
        console.error("Error fetching home section:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch home section" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    if (url.pathname === "/api/gallery" && request.method === "GET") {
      try {
        return addCorsHeaders(
          await handleGetPublicGallery(env, url.origin),
          origin,
        );
      } catch (error) {
        console.error("Error fetching public gallery:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch gallery" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    const galleryMediaMatch = url.pathname.match(
      /^\/api\/gallery\/media\/([^/]+)$/,
    );

    if (galleryMediaMatch?.[1] && request.method === "GET") {
      try {
        const itemId = decodeURIComponent(galleryMediaMatch[1]);
        return addCorsHeaders(
          await handleGetPublicGalleryMedia(request, env, itemId),
          origin,
        );
      } catch (error) {
        if (error instanceof HttpError) {
          return addCorsHeaders(
            Response.json(
              { error: error.message },
              { status: error.status },
            ),
            origin,
          );
        }

        if (error instanceof URIError) {
          return addCorsHeaders(
            Response.json(
              { error: "Elemento no encontrado" },
              { status: 404 },
            ),
            origin,
          );
        }

        console.error("Error fetching gallery media:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch gallery media" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    // GET GENERAL BUSINESS SETTINGS
    if (url.pathname === "/api/settings" && request.method === "GET") {
      try {
        const result = await env.DB
          .prepare(
            `SELECT content
             FROM site_settings
             WHERE setting_key = 'business'`,
          )
          .first<{ content: string }>();

        if (!result) {
          return addCorsHeaders(
            Response.json(
              { error: "Business settings not found" },
              { status: 404 },
            ),
            origin,
          );
        }

        return addCorsHeaders(
          Response.json(JSON.parse(result.content)),
          origin,
        );
      } catch (error) {
        console.error("Error fetching business settings:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch business settings" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    // GET WORKS WITH MEDIA
    if (url.pathname === "/api/works" && request.method === "GET") {
      try {
        const { results: works } = await env.DB
          .prepare(
            `SELECT id, title, description, position, created_at
             FROM works
             WHERE status = 'published'
             ORDER BY position ASC`,
          )
          .all<WorkRow>();

        const { results: media } = await env.DB
          .prepare(
            `SELECT
               wm.id,
               wm.work_id,
               wm.media_type,
               wm.alt_text,
               wm.position
             FROM work_media wm
             INNER JOIN works w ON w.id = wm.work_id
             WHERE w.status = 'published'
             ORDER BY wm.position ASC`,
          )
          .all<WorkMediaRow>();

        const worksWithMedia = works.map((work) => ({
          ...work,
          media: media
            .filter((item) => item.work_id === work.id)
            .map((item) => ({
              id: item.id,
              media_type: item.media_type,
              alt_text: item.alt_text,
              position: item.position,
              url: `${url.origin}/api/media/${item.id}`,
            })),
        }));

        return addCorsHeaders(
          Response.json(worksWithMedia),
          origin,
        );
      } catch (error) {
        console.error("Error fetching works:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch works" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    if (url.pathname === "/api/media" && request.method === "GET") {
      try {
        const key = url.searchParams.get("key");

        if (!key || !key.startsWith("home/")) {
          return addCorsHeaders(
            new Response("Invalid media key", { status: 400 }),
            origin,
          );
        }

        const object = await env.MEDIA.get(key);

        if (!object) {
          return addCorsHeaders(
            new Response("File not found", { status: 404 }),
            origin,
          );
        }

        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set("ETag", object.httpEtag);
        headers.set("Cache-Control", "public, max-age=3600");

        return addCorsHeaders(
          new Response(object.body, { headers }),
          origin,
        );
      } catch (error) {
        console.error("Error fetching home media:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch home media" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    // GET MEDIA FROM R2
    const mediaMatch = url.pathname.match(/^\/api\/media\/([^/]+)$/);

    if (mediaMatch?.[1] && request.method === "GET") {
      try {
        const mediaId = mediaMatch[1];

        const media = await env.DB
          .prepare(
            `SELECT wm.object_key
             FROM work_media wm
             INNER JOIN works w ON w.id = wm.work_id
             WHERE wm.id = ?
               AND w.status = 'published'`,
          )
          .bind(mediaId)
          .first<{ object_key: string }>();

        if (!media) {
          return addCorsHeaders(
            new Response("Media not found", { status: 404 }),
            origin,
          );
        }

        const object = await env.MEDIA.get(media.object_key);

        if (!object) {
          return addCorsHeaders(
            new Response("File not found", { status: 404 }),
            origin,
          );
        }

        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set("ETag", object.httpEtag);
        headers.set("Cache-Control", "public, max-age=3600");

        return addCorsHeaders(
          new Response(object.body, { headers }),
          origin,
        );
      } catch (error) {
        console.error("Error fetching media:", error);

        return addCorsHeaders(
          Response.json(
            { error: "Could not fetch media" },
            { status: 500 },
          ),
          origin,
        );
      }
    }

    return addCorsHeaders(
      new Response("Not Found", { status: 404 }),
      origin,
    );
  },
};
