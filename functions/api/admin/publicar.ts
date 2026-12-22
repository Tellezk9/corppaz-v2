// POST /api/admin/publicar -> reconstruye el sitio (por si la publicación automática falló).
import { json } from '../../../server/http';
import { publicarSitio } from '../../../server/convocatorias';
import type { Contexto } from '../../../server/tipos';

export const onRequestPost = async ({ env, data }: Contexto<{ email: string; ip: string | null }>) =>
  json(await publicarSitio(env, data));
