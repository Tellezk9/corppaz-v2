// Respuestas del API del panel. Nunca se devuelven detalles internos de errores.

export class ErrorHttp extends Error {
  constructor(public estado: number, mensaje: string, public extra?: Record<string, unknown>) {
    super(mensaje);
  }
}

const CABECERAS_SEGURAS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function json(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS_SEGURAS });
}

/** Copia la respuesta agregando las cabeceras de seguridad. */
export function asegurar(res: Response): Response {
  const nueva = new Response(res.body, res);
  for (const [k, v] of Object.entries(CABECERAS_SEGURAS)) {
    if (k === 'Content-Type' && nueva.headers.has(k)) continue;
    nueva.headers.set(k, v);
  }
  return nueva;
}

export function respuestaDeError(e: unknown): Response {
  if (e instanceof ErrorHttp) return json({ error: e.message, ...e.extra }, e.estado);
  console.error('Error inesperado en el API del panel:', e);
  return json({ error: 'Ocurrió un error inesperado. Intenta de nuevo.' }, 500);
}

/** Lee el cuerpo JSON con límite de tamaño. */
export async function leerJson(request: Request, maxBytes: number): Promise<unknown> {
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > maxBytes) throw new ErrorHttp(413, 'Los datos son demasiado grandes.');
  try {
    return JSON.parse(texto);
  } catch {
    throw new ErrorHttp(400, 'Datos inválidos.');
  }
}
