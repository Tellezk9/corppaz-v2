// Se ejecuta antes de CUALQUIER ruta de /api/admin/*.
// 1. Identidad: token de Cloudflare Access verificado + correo en ADMIN_EMAILS (server/auth.ts).
// 2. Escrituras (POST/PUT/PATCH/DELETE): mismo origen, cabecera propia, JSON y tamaño máximo
//    (evita que otro sitio haga peticiones a nombre del usuario: CSRF).
// 3. Cabeceras de seguridad en todas las respuestas.

import { identificar } from '../../../server/auth';
import { ErrorHttp, asegurar, respuestaDeError } from '../../../server/http';
import type { Contexto } from '../../../server/tipos';
import { LIMITES } from '../../../src/lib/admin/esquema';

const METODOS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

export const onRequest = async (ctx: Contexto<{ email: string; ip: string | null }>) => {
  try {
    const { request, env } = ctx;
    const metodo = request.method.toUpperCase();
    if (!METODOS.has(metodo)) throw new ErrorHttp(405, 'Método no permitido.');

    const email = await identificar(request, env);

    if (metodo !== 'GET') {
      const url = new URL(request.url);
      if (request.headers.get('Origin') !== url.origin) throw new ErrorHttp(403, 'Petición rechazada.');
      const sitio = request.headers.get('Sec-Fetch-Site');
      if (sitio && sitio !== 'same-origin') throw new ErrorHttp(403, 'Petición rechazada.');
      if (request.headers.get('X-Corppaz-Admin') !== '1') throw new ErrorHttp(403, 'Petición rechazada.');
      if (Number(request.headers.get('Content-Length') ?? 0) > LIMITES.cuerpoBytes) {
        throw new ErrorHttp(413, 'Los datos son demasiado grandes.');
      }
      if (metodo !== 'DELETE' && !(request.headers.get('Content-Type') ?? '').toLowerCase().startsWith('application/json')) {
        throw new ErrorHttp(415, 'Formato no permitido.');
      }
    }

    ctx.data.email = email;
    ctx.data.ip = request.headers.get('CF-Connecting-IP');
    return asegurar(await ctx.next());
  } catch (e) {
    return respuestaDeError(e);
  }
};
