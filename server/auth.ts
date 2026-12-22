// Identidad del usuario del panel /admin.
//
// Cloudflare Access (Zero Trust) se pone delante de /admin y /api/admin: pide el correo,
// manda un código y solo deja pasar a los correos de su política. A cada petición que deja
// pasar le agrega la cabecera Cf-Access-Jwt-Assertion, un token firmado por Cloudflare.
//
// Aquí no se confía en nada más: se verifica la firma del token con las llaves públicas del
// equipo de Access, el emisor (iss), la aplicación (aud) y la vigencia (exp/nbf), y además el
// correo tiene que estar en ADMIN_EMAILS. Si falta configuración, se rechaza todo.

import type { Env } from './tipos';
import { ErrorHttp } from './http';

const ALGORITMO = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;
const DURACION_CACHE_LLAVES = 10 * 60 * 1000;
const MARGEN_RELOJ = 60; // segundos

type Llaves = { origen: string; llaves: Map<string, CryptoKey>; vence: number; ultimaRecarga: number };
let cache: Llaves | null = null;

function base64UrlABytes(texto: string): Uint8Array {
  const b64 = texto.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (texto.length % 4)) % 4);
  const binario = atob(b64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

function leerJson(parte: string): Record<string, unknown> {
  const valor = JSON.parse(new TextDecoder().decode(base64UrlABytes(parte)));
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw new Error('JSON inválido');
  return valor;
}

/** "corppaz", "corppaz.cloudflareaccess.com" o "https://corppaz.cloudflareaccess.com" -> "https://corppaz.cloudflareaccess.com". */
export function normalizarEquipo(valor: string): string {
  let host = valor.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
  if (/^[a-z0-9-]+$/.test(host)) host = `${host}.cloudflareaccess.com`;
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(host)) {
    throw new Error('ACCESS_TEAM_DOMAIN debe ser <equipo>.cloudflareaccess.com');
  }
  return `https://${host}`;
}

async function llavesDeAccess(origen: string, forzar = false): Promise<Map<string, CryptoKey>> {
  const ahora = Date.now();
  if (cache && cache.origen === origen) {
    const vigente = cache.vence > ahora;
    // Recargar por llave desconocida (rotación) como mucho una vez por minuto.
    if (vigente && (!forzar || ahora - cache.ultimaRecarga < 60_000)) return cache.llaves;
  }
  const res = await fetch(`${origen}/cdn-cgi/access/certs`, { cf: { cacheTtl: 300 } } as RequestInit);
  if (!res.ok) throw new Error(`No se pudieron leer las llaves de Access (${res.status})`);
  const { keys } = (await res.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
  const llaves = new Map<string, CryptoKey>();
  for (const jwk of keys ?? []) {
    if (jwk.kty !== 'RSA' || !jwk.kid) continue;
    llaves.set(jwk.kid, await crypto.subtle.importKey('jwk', jwk, ALGORITMO, false, ['verify']));
  }
  cache = { origen, llaves, vence: ahora + DURACION_CACHE_LLAVES, ultimaRecarga: ahora };
  return llaves;
}

/** Verifica el token de Access y devuelve el correo. Lanza error si algo no cuadra. */
export async function verificarTokenAccess(token: string, equipo: string, aud: string): Promise<string> {
  const partes = token.split('.');
  if (partes.length !== 3) throw new Error('Token mal formado');
  const [h, p, firma] = partes;

  const cabecera = leerJson(h);
  if (cabecera.alg !== 'RS256' || typeof cabecera.kid !== 'string') throw new Error('Algoritmo no permitido');

  let llave = (await llavesDeAccess(equipo)).get(cabecera.kid);
  if (!llave) llave = (await llavesDeAccess(equipo, true)).get(cabecera.kid);
  if (!llave) throw new Error('Llave desconocida');

  const valida = await crypto.subtle.verify(ALGORITMO, llave, base64UrlABytes(firma), new TextEncoder().encode(`${h}.${p}`));
  if (!valida) throw new Error('Firma inválida');

  const datos = leerJson(p);
  const ahora = Math.floor(Date.now() / 1000);
  if (typeof datos.exp !== 'number' || datos.exp + MARGEN_RELOJ < ahora) throw new Error('Token vencido');
  if (typeof datos.nbf === 'number' && datos.nbf - MARGEN_RELOJ > ahora) throw new Error('Token aún no válido');
  if (datos.iss !== equipo) throw new Error('Emisor incorrecto');
  const auds = Array.isArray(datos.aud) ? datos.aud : [datos.aud];
  if (!auds.includes(aud)) throw new Error('Aplicación incorrecta');
  if (typeof datos.email !== 'string' || !datos.email.includes('@')) throw new Error('Token sin correo');

  return datos.email.trim().toLowerCase();
}

export function correosPermitidos(valor: string | undefined): Set<string> {
  return new Set(
    (valor ?? '')
      .split(/[\s,;]+/)
      .map((c) => c.trim().toLowerCase())
      .filter((c) => c.includes('@'))
  );
}

/** Devuelve el correo del usuario autenticado o lanza ErrorHttp 401/403/500. */
export async function identificar(request: Request, env: Env): Promise<string> {
  const url = new URL(request.url);

  // Solo en tu computador (wrangler pages dev): no hay Access, se usa ADMIN_DEV_EMAIL de .dev.vars.
  // En Cloudflare la URL nunca es localhost, así que esto no se puede activar en producción.
  if ((url.hostname === 'localhost' || url.hostname === '127.0.0.1') && env.ADMIN_DEV_EMAIL) {
    return env.ADMIN_DEV_EMAIL.trim().toLowerCase();
  }

  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.ADMIN_EMAILS) {
    console.error('Panel admin sin configurar: faltan ACCESS_TEAM_DOMAIN, ACCESS_AUD o ADMIN_EMAILS');
    throw new ErrorHttp(503, 'El panel todavía no está configurado.');
  }

  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) throw new ErrorHttp(401, 'Inicia sesión para continuar.');

  let correo: string;
  try {
    correo = await verificarTokenAccess(token, normalizarEquipo(env.ACCESS_TEAM_DOMAIN), env.ACCESS_AUD.trim());
  } catch (e) {
    console.warn('Token de Access rechazado:', (e as Error).message);
    throw new ErrorHttp(401, 'Tu sesión no es válida. Recarga la página para iniciar sesión de nuevo.');
  }

  if (!correosPermitidos(env.ADMIN_EMAILS).has(correo)) {
    console.warn('Correo sin permiso en ADMIN_EMAILS:', correo);
    throw new ErrorHttp(403, 'Tu correo no tiene permiso para usar el panel.');
  }
  return correo;
}
