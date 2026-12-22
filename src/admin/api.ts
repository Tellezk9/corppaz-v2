// Llamadas al API del panel (functions/api/admin). Mismo origen, con la cabecera que exige el
// middleware para escrituras. Si la sesión de Cloudflare Access venció, Access responde con una
// redirección: se detecta y se pide recargar.

import type { DatosConvocatoria, Tipo } from '../lib/admin/esquema';

export type Resumen = {
  id: string;
  slug: string;
  tipo: Tipo;
  activa: boolean;
  destacada: boolean;
  orden: number;
  title: string;
  cronograma: { actividad: string; fecha: string; hora: string }[];
  creado: string;
  actualizado: string;
};

export type Completa = Omit<Resumen, 'title' | 'cronograma'> & { data: DatosConvocatoria };
export type Publicacion = { publicado: boolean; motivo?: string };

export class ErrorApi extends Error {
  constructor(mensaje: string, public estado: number, public errores?: Record<string, string>) {
    super(mensaje);
  }
}

async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/admin/${ruta}`, {
      method: metodo,
      credentials: 'same-origin',
      redirect: 'manual',
      headers: {
        Accept: 'application/json',
        ...(metodo === 'GET' ? {} : { 'X-Corppaz-Admin': '1' }),
        ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.', 0);
  }
  if (res.type === 'opaqueredirect' || res.status === 401) {
    throw new ErrorApi('Tu sesión venció. Recarga la página para iniciar sesión de nuevo.', 401);
  }
  const datos = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ErrorApi(datos?.error ?? `Error ${res.status}`, res.status, datos?.errores);
  }
  return datos as T;
}

export const api = {
  yo: () => pedir<{ email: string }>('GET', 'yo'),
  listar: () => pedir<{ convocatorias: Resumen[] }>('GET', 'convocatorias'),
  obtener: (id: string) => pedir<{ convocatoria: Completa }>('GET', `convocatorias/${encodeURIComponent(id)}`),
  crear: (c: unknown) => pedir<{ convocatoria: Completa; publicacion: Publicacion }>('POST', 'convocatorias', c),
  guardar: (id: string, c: unknown) =>
    pedir<{ convocatoria: Completa; publicacion: Publicacion }>('PUT', `convocatorias/${encodeURIComponent(id)}`, c),
  estado: (id: string, cambios: { activa?: boolean; destacada?: boolean }) =>
    pedir<{ convocatoria: Completa; publicacion: Publicacion }>('PATCH', `convocatorias/${encodeURIComponent(id)}`, cambios),
  eliminar: (id: string) => pedir<{ ok: true; publicacion: Publicacion }>('DELETE', `convocatorias/${encodeURIComponent(id)}`),
  publicar: () => pedir<Publicacion>('POST', 'publicar'),
};
