// Tipos mínimos del entorno de Cloudflare Pages Functions (sin depender de @cloudflare/workers-types).

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: { changes?: number; [k: string]: unknown };
}

export interface D1PreparedStatement {
  bind(...valores: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(sentencias: D1PreparedStatement[]): Promise<D1Result[]>;
}

/** Variables y secretos (Cloudflare Pages → Settings → Variables and Secrets, como "Secret"). */
export interface Env {
  DB: D1Database;
  /** Equipo de Zero Trust, ej. corppaz.cloudflareaccess.com */
  ACCESS_TEAM_DOMAIN?: string;
  /** "Application Audience (AUD) Tag" de la aplicación de Access del panel */
  ACCESS_AUD?: string;
  /** Correos con permiso, separados por coma */
  ADMIN_EMAILS?: string;
  /** Deploy Hook de Pages (rama main) para reconstruir el sitio al guardar */
  DEPLOY_HOOK_URL?: string;
  /** Solo en local (.dev.vars): correo con el que se entra sin Access en localhost */
  ADMIN_DEV_EMAIL?: string;
}

export interface Contexto<Datos = { email: string }> {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  data: Datos;
  next(): Promise<Response>;
  waitUntil(promesa: Promise<unknown>): void;
}
