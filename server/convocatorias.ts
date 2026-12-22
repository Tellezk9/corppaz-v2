// Acceso a D1 del panel. TODAS las consultas usan parámetros (bind): ningún valor que venga
// del usuario se pega dentro del SQL, así que no hay forma de hacer SQL injection.

import type { D1Database, D1PreparedStatement, Env } from './tipos';
import { ErrorHttp } from './http';
import { crearSlug, type ConvocatoriaEntrada } from '../src/lib/admin/esquema';

export type FilaConvocatoria = {
  id: string;
  slug: string | null;
  tipo: 'vacante' | 'cotizacion';
  activa: number;
  destacada: number;
  orden: number;
  data: string;
  creado: string;
  actualizado: string;
};

const AHORA = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export async function listar(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT id, slug, tipo, activa, destacada, orden, json_extract(data, '$.title') AS title,
              json_extract(data, '$.cronograma') AS cronograma, creado, actualizado
         FROM convocatorias ORDER BY orden, creado DESC`
    )
    .all<Record<string, unknown>>();
  return results.map((f) => ({
    id: f.id,
    slug: f.slug ?? f.id,
    tipo: f.tipo,
    activa: f.activa === 1,
    destacada: f.destacada === 1,
    orden: f.orden,
    title: f.title,
    cronograma: typeof f.cronograma === 'string' ? JSON.parse(f.cronograma) : [],
    creado: f.creado,
    actualizado: f.actualizado,
  }));
}

export async function obtenerFila(db: D1Database, id: string): Promise<FilaConvocatoria | null> {
  return db
    .prepare('SELECT id, slug, tipo, activa, destacada, orden, data, creado, actualizado FROM convocatorias WHERE id = ?')
    .bind(id)
    .first<FilaConvocatoria>();
}

export function aRespuesta(f: FilaConvocatoria) {
  return {
    id: f.id,
    slug: f.slug ?? f.id,
    tipo: f.tipo,
    activa: f.activa === 1,
    destacada: f.destacada === 1,
    orden: f.orden,
    data: JSON.parse(f.data),
    creado: f.creado,
    actualizado: f.actualizado,
  };
}

/** Slug libre a partir del deseado: "x", "x-2", "x-3"… */
async function slugLibre(db: D1Database, deseado: string, idPropio?: string): Promise<string> {
  const base = deseado || 'convocatoria';
  for (let n = 1; n <= 50; n++) {
    const sufijo = n === 1 ? '' : `-${n}`;
    const candidato = base.slice(0, 80 - sufijo.length).replace(/-+$/, '') + sufijo;
    const usado = await db
      .prepare('SELECT id FROM convocatorias WHERE (slug = ? OR id = ?) AND id <> ?')
      .bind(candidato, candidato, idPropio ?? '')
      .first();
    if (!usado) return candidato;
  }
  throw new ErrorHttp(409, 'No se encontró una dirección libre para esta convocatoria. Cambia el título o la dirección.');
}

function auditoria(db: D1Database, email: string, ip: string | null, accion: string, id: string, antes: string | null, despues: string | null): D1PreparedStatement {
  return db
    .prepare('INSERT INTO auditoria (email, ip, accion, convocatoria_id, antes, despues) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(email, ip, accion, id, antes, despues);
}

export type Quien = { email: string; ip: string | null };

export async function crear(db: D1Database, entrada: ConvocatoriaEntrada, quien: Quien) {
  const id = crypto.randomUUID();
  const slug = await slugLibre(db, entrada.slug ?? crearSlug(entrada.data.title));
  const data = JSON.stringify(entrada.data);
  await db.batch([
    db
      .prepare(
        `INSERT INTO convocatorias (id, slug, tipo, activa, destacada, orden, data, creado, actualizado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ${AHORA}, ${AHORA})`
      )
      .bind(id, slug, entrada.tipo, entrada.activa ? 1 : 0, entrada.destacada ? 1 : 0, entrada.orden, data),
    auditoria(db, quien.email, quien.ip, 'crear', id, null, JSON.stringify({ ...entrada, slug })),
  ]);
  const fila = await obtenerFila(db, id);
  return aRespuesta(fila!);
}

/**
 * Actualiza solo si nadie la cambió desde que se abrió (actualizadoEsperado), para que dos
 * personas editando a la vez no se pisen.
 */
export async function actualizar(db: D1Database, id: string, entrada: ConvocatoriaEntrada, actualizadoEsperado: string, quien: Quien) {
  const actual = await obtenerFila(db, id);
  if (!actual) throw new ErrorHttp(404, 'Esa convocatoria ya no existe.');
  if (actual.actualizado !== actualizadoEsperado) {
    throw new ErrorHttp(409, 'Alguien más guardó cambios en esta convocatoria mientras la editabas. Recarga para ver la versión actual.');
  }
  if (actual.tipo !== entrada.tipo) throw new ErrorHttp(400, 'No se puede cambiar el tipo de una convocatoria.');

  const slugActual = actual.slug ?? actual.id;
  const slug = entrada.slug && entrada.slug !== slugActual ? await slugLibre(db, entrada.slug, id) : slugActual;
  const data = JSON.stringify(entrada.data);

  const [res] = await db.batch([
    db
      .prepare(
        `UPDATE convocatorias SET slug = ?, activa = ?, destacada = ?, orden = ?, data = ?, actualizado = ${AHORA}
          WHERE id = ? AND actualizado = ?`
      )
      .bind(slug, entrada.activa ? 1 : 0, entrada.destacada ? 1 : 0, entrada.orden, data, id, actualizadoEsperado),
    auditoria(db, quien.email, quien.ip, 'editar', id, JSON.stringify(aRespuesta(actual)), JSON.stringify({ ...entrada, slug })),
  ]);
  if (!res.meta.changes) {
    throw new ErrorHttp(409, 'Alguien más guardó cambios en esta convocatoria mientras la editabas. Recarga para ver la versión actual.');
  }
  return aRespuesta((await obtenerFila(db, id))!);
}

/** Cambia solo activa/destacada/orden (botones rápidos de la lista). */
export async function cambiarEstado(db: D1Database, id: string, cambios: { activa?: boolean; destacada?: boolean }, quien: Quien) {
  const actual = await obtenerFila(db, id);
  if (!actual) throw new ErrorHttp(404, 'Esa convocatoria ya no existe.');
  const activa = cambios.activa ?? actual.activa === 1;
  const destacada = cambios.destacada ?? actual.destacada === 1;
  await db.batch([
    db
      .prepare(`UPDATE convocatorias SET activa = ?, destacada = ?, actualizado = ${AHORA} WHERE id = ?`)
      .bind(activa ? 1 : 0, destacada ? 1 : 0, id),
    auditoria(db, quien.email, quien.ip, 'editar', id, JSON.stringify(aRespuesta(actual)), JSON.stringify({ activa, destacada })),
  ]);
  return aRespuesta((await obtenerFila(db, id))!);
}

export async function eliminar(db: D1Database, id: string, quien: Quien) {
  const actual = await obtenerFila(db, id);
  if (!actual) throw new ErrorHttp(404, 'Esa convocatoria ya no existe.');
  await db.batch([
    db.prepare('DELETE FROM convocatorias WHERE id = ?').bind(id),
    auditoria(db, quien.email, quien.ip, 'eliminar', id, JSON.stringify(aRespuesta(actual)), null),
  ]);
}

/** Pide a Cloudflare Pages que reconstruya el sitio (Deploy Hook). */
export async function publicarSitio(env: Env, quien: Quien): Promise<{ publicado: boolean; motivo?: string }> {
  const hook = env.DEPLOY_HOOK_URL?.trim();
  if (!hook) return { publicado: false, motivo: 'La publicación automática no está configurada (falta DEPLOY_HOOK_URL).' };
  if (!/^https:\/\/api\.cloudflare\.com\/client\/v4\/pages\/webhooks\/deploy_hooks\/[A-Za-z0-9-]+$/.test(hook)) {
    console.error('DEPLOY_HOOK_URL no parece un Deploy Hook de Cloudflare Pages');
    return { publicado: false, motivo: 'La dirección de publicación (DEPLOY_HOOK_URL) no es válida.' };
  }
  const res = await fetch(hook, { method: 'POST' });
  if (!res.ok) {
    console.error('Deploy Hook respondió', res.status);
    return { publicado: false, motivo: 'Cloudflare no aceptó la publicación. Intenta con el botón "Publicar ahora".' };
  }
  await auditoria(env.DB, quien.email, quien.ip, 'publicar', '', null, null).run();
  return { publicado: true };
}
