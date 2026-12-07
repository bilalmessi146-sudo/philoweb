// Environment bindings for the Cloudflare deployment.
// Values are set in the Cloudflare dashboard (Pages -> Settings ->
// Environment variables) or in .dev.vars for local `wrangler pages dev`.
// NEVER commit real secrets to the repository.

export interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  /** Workers Static Assets binding (set in wrangler.toml [assets]). */
  ASSETS?: AssetsBinding;
  /** Turso database URL, e.g. libsql://your-db-your-org.turso.io */
  TURSO_DATABASE_URL: string;
  /** Turso auth token (created in the Turso dashboard). */
  TURSO_AUTH_TOKEN: string;
  /** Secret used to sign JWT session tokens. Use a long random string. */
  JWT_SECRET?: string;
  /** Google Gemini API key (same key as the local .env). */
  GEMINI_API_KEY?: string;
  /** Optional primary Gemini model override. */
  GEMINI_MODEL?: string;
  /** Optional comma-separated fallback Gemini models. */
  GEMINI_FALLBACK_MODELS?: string;
  /**
   * Optional owner-panel passcode. When set in Cloudflare it overrides the
   * built-in hashed fallback and can be rotated without a deploy.
   */
  ADMIN_KEY?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  academicStream?: string;
  gradeLevel?: string;
}

export type AppVariables = {
  user: AuthUser;
};
