export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  SESSION_SECRET?: string;
  ALLOWED_ORIGINS?: string;
}
