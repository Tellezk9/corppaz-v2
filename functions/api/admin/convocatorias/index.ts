// GET  /api/admin/convocatorias -> lista (sin el contenido completo)
// POST /api/admin/convocatorias -> crea una convocatoria y publica el sitio
import { ErrorHttp, json, leerJson } from '../../../../server/http';
import { crear, listar, publicarSitio } from '../../../../server/convocatorias';
import type { Contexto } from '../../../../server/tipos';
import { LIMITES, validarConvocatoria } from '../../../../src/lib/admin/esquema';

type Ctx = Contexto<{ email: string; ip: string | null }>;

export const onRequestGet = async ({ env }: Ctx) => json({ convocatorias: await listar(env.DB) });

export const onRequestPost = async ({ request, env, data }: Ctx) => {
  const resultado = validarConvocatoria(await leerJson(request, LIMITES.cuerpoBytes));
  if (!resultado.ok) throw new ErrorHttp(422, 'Revisa los campos marcados.', { errores: resultado.errores });

  const convocatoria = await crear(env.DB, resultado.valor, data);
  const publicacion = await publicarSitio(env, data);
  return json({ convocatoria, publicacion }, 201);
};
