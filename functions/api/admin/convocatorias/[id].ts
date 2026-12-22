// GET    /api/admin/convocatorias/:id -> convocatoria completa
// PUT    /api/admin/convocatorias/:id -> guarda cambios ({ ...convocatoria, actualizado }) y publica
// PATCH  /api/admin/convocatorias/:id -> solo activa / destacada ({ activa?, destacada? }) y publica
// DELETE /api/admin/convocatorias/:id -> elimina (queda copia en la tabla auditoria) y publica
import { ErrorHttp, json, leerJson } from '../../../../server/http';
import { aRespuesta, actualizar, cambiarEstado, eliminar, obtenerFila, publicarSitio } from '../../../../server/convocatorias';
import type { Contexto } from '../../../../server/tipos';
import { LIMITES, validarConvocatoria } from '../../../../src/lib/admin/esquema';

type Ctx = Contexto<{ email: string; ip: string | null }>;

function idValido(params: Ctx['params']): string {
  const id = params.id;
  if (typeof id !== 'string' || !/^[A-Za-z0-9-]{1,100}$/.test(id)) throw new ErrorHttp(404, 'Convocatoria no encontrada.');
  return id;
}

export const onRequestGet = async ({ env, params }: Ctx) => {
  const fila = await obtenerFila(env.DB, idValido(params));
  if (!fila) throw new ErrorHttp(404, 'Convocatoria no encontrada.');
  return json({ convocatoria: aRespuesta(fila) });
};

export const onRequestPut = async ({ request, env, params, data }: Ctx) => {
  const id = idValido(params);
  const cuerpo = await leerJson(request, LIMITES.cuerpoBytes);
  const actualizado = (cuerpo as { actualizado?: unknown })?.actualizado;
  if (typeof actualizado !== 'string' || actualizado.length > 40) throw new ErrorHttp(400, 'Falta la versión de la convocatoria.');

  const resultado = validarConvocatoria(cuerpo);
  if (!resultado.ok) throw new ErrorHttp(422, 'Revisa los campos marcados.', { errores: resultado.errores });

  const convocatoria = await actualizar(env.DB, id, resultado.valor, actualizado, data);
  const publicacion = await publicarSitio(env, data);
  return json({ convocatoria, publicacion });
};

export const onRequestPatch = async ({ request, env, params, data }: Ctx) => {
  const id = idValido(params);
  const cuerpo = (await leerJson(request, 1024)) as Record<string, unknown> | null;
  const cambios: { activa?: boolean; destacada?: boolean } = {};
  if (typeof cuerpo?.activa === 'boolean') cambios.activa = cuerpo.activa;
  if (typeof cuerpo?.destacada === 'boolean') cambios.destacada = cuerpo.destacada;
  if (Object.keys(cambios).length === 0) throw new ErrorHttp(400, 'No hay cambios.');

  const convocatoria = await cambiarEstado(env.DB, id, cambios, data);
  const publicacion = await publicarSitio(env, data);
  return json({ convocatoria, publicacion });
};

export const onRequestDelete = async ({ env, params, data }: Ctx) => {
  await eliminar(env.DB, idValido(params), data);
  const publicacion = await publicarSitio(env, data);
  return json({ ok: true, publicacion });
};
