import { ErrorApi, type Publicacion } from './api';

export type Aviso = { tipo: 'ok' | 'error' | 'info'; texto: string };
export type Avisar = (aviso: Aviso) => void;

export function ir(hash: string) {
  location.hash = hash;
}

/** Texto para el usuario según el resultado de la publicación automática. */
export function textoPublicacion(p: Publicacion, accion = 'Guardado'): Aviso {
  return p.publicado
    ? { tipo: 'ok', texto: `${accion}. El sitio se está actualizando: los cambios se verán en corppaz.org en 1 a 3 minutos.` }
    : { tipo: 'info', texto: `${accion}, pero el sitio no se actualizó: ${p.motivo ?? 'error desconocido'}` };
}

export function mensajeError(e: unknown): string {
  return e instanceof ErrorApi ? e.message : 'Ocurrió un error inesperado.';
}
