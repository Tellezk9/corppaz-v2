// GET /api/admin/yo -> correo de quien inició sesión.
import { json } from '../../../server/http';
import type { Contexto } from '../../../server/tipos';

export const onRequestGet = async ({ data }: Contexto) => json({ email: data.email });
