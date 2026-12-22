// Validación de convocatorias. La usa el API (functions/api/admin), que es quien decide,
// y el formulario del panel, para avisar antes de enviar.
//
// Seguridad:
// - Solo se aceptan los campos de esta lista; cualquier otro se descarta.
// - Cada texto tiene un largo máximo y se limpian caracteres de control.
// - Los objetos se arman de cero (nada de copiar lo que llega), así que claves como
//   "__proto__" o "constructor" nunca pasan.

export type Tipo = 'vacante' | 'cotizacion';
export const TIPOS: Tipo[] = ['vacante', 'cotizacion'];

export type Item = { item: string; nombre: string; unidad: string; cantidad: string };
export type FilaCronograma = { actividad: string; fecha: string; hora: string; lugar: string };
export type Postulacion = { emails: string[]; asunto: string; instrucciones: string };

export type DatosConvocatoria = {
  title: string;
  subTitle: string;
  location: string;
  area: string;
  contractType: string;
  salary: string;
  duration: string;
  totalValue?: string;
  antecedentes: string;
  objeto: string;
  alcance: string;
  supervisor: string;
  formaPago: string;
  actividades?: string[];
  productos?: string[];
  perfil?: string[];
  criterios?: string[];
  requisitosCotizacion?: string[];
  documentos: string[];
  principios: string[];
  items?: Item[];
  cronograma: FilaCronograma[];
  postulacion: Postulacion;
};

export type ConvocatoriaEntrada = {
  tipo: Tipo;
  slug?: string;
  activa: boolean;
  destacada: boolean;
  orden: number;
  data: DatosConvocatoria;
};

export const LIMITES = {
  titulo: 200,
  corto: 400,
  largo: 20000,
  elementoLista: 3000,
  elementosLista: 100,
  filasItems: 500,
  filasCronograma: 40,
  correos: 10,
  slug: 80,
  cuerpoBytes: 512 * 1024,
} as const;

export const CAMPOS_CORTOS = ['subTitle', 'location', 'area', 'contractType', 'salary', 'duration'] as const;
export const CAMPOS_LARGOS = ['antecedentes', 'objeto', 'alcance', 'supervisor', 'formaPago'] as const;
export const LISTAS_POR_TIPO: Record<Tipo, readonly string[]> = {
  vacante: ['actividades', 'productos', 'perfil', 'criterios', 'documentos', 'principios'],
  cotizacion: ['requisitosCotizacion', 'documentos', 'principios'],
};

export const SLUG_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CORREO_VALIDO = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63})+$/;

/** "TDR - Adquisición de Motores" -> "adquisicion-de-motores". */
export function crearSlug(titulo: string): string {
  return String(titulo ?? '')
    .replace(/^\s*TDR\s*[-–—:]\s*/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITES.slug)
    .replace(/-+$/, '');
}

/** Quita caracteres de control (menos salto de línea y tabulador), normaliza saltos y espacios de los extremos. */
function limpiar(valor: string): string {
  return valor
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\u2028\u2029\uFEFF]/g, '')
    .replace(/<(\/?)strong>/gi, '**') // negritas de datos antiguos -> formato del panel
    .trim();
}

type Errores = Record<string, string>;

class Lector {
  errores: Errores = {};

  texto(valor: unknown, campo: string, max: number, opciones: { requerido?: boolean; unaLinea?: boolean } = {}): string {
    if (valor === undefined || valor === null) valor = '';
    if (typeof valor === 'number' && Number.isFinite(valor)) valor = String(valor);
    if (typeof valor !== 'string') {
      this.errores[campo] = 'Debe ser texto.';
      return '';
    }
    let limpio = limpiar(valor);
    if (opciones.unaLinea) limpio = limpio.replace(/\s*\n\s*/g, ' ');
    if (opciones.requerido && !limpio) this.errores[campo] = 'Este campo es obligatorio.';
    if (limpio.length > max) this.errores[campo] = `Máximo ${max} caracteres (tiene ${limpio.length}).`;
    return limpio;
  }

  listaTextos(valor: unknown, campo: string, maxElementos: number, maxLargo: number): string[] {
    if (valor === undefined || valor === null) return [];
    if (!Array.isArray(valor)) {
      this.errores[campo] = 'Debe ser una lista.';
      return [];
    }
    if (valor.length > maxElementos) this.errores[campo] = `Máximo ${maxElementos} elementos.`;
    return valor
      .slice(0, maxElementos)
      .map((v, i) => this.texto(v, `${campo}.${i}`, maxLargo, { unaLinea: true }))
      .filter(Boolean);
  }

  filas<T>(valor: unknown, campo: string, max: number, leer: (fila: Record<string, unknown>, prefijo: string) => T): T[] {
    if (valor === undefined || valor === null) return [];
    if (!Array.isArray(valor)) {
      this.errores[campo] = 'Debe ser una lista.';
      return [];
    }
    if (valor.length > max) this.errores[campo] = `Máximo ${max} filas.`;
    return valor.slice(0, max).flatMap((fila, i) => {
      if (!fila || typeof fila !== 'object' || Array.isArray(fila)) {
        this.errores[`${campo}.${i}`] = 'Fila inválida.';
        return [];
      }
      return [leer(fila as Record<string, unknown>, `${campo}.${i}`)];
    });
  }
}

export type Resultado =
  | { ok: true; valor: ConvocatoriaEntrada }
  | { ok: false; errores: Errores };

/** Valida y normaliza lo que llega del formulario. Nunca devuelve campos que no estén aquí. */
export function validarConvocatoria(entrada: unknown): Resultado {
  const l = new Lector();
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    return { ok: false, errores: { _: 'Datos inválidos.' } };
  }
  const e = entrada as Record<string, unknown>;

  const tipo = e.tipo as Tipo;
  if (!TIPOS.includes(tipo)) return { ok: false, errores: { tipo: 'Tipo inválido.' } };

  const activa = e.activa === true;
  const destacada = e.destacada === true;
  const orden = typeof e.orden === 'number' && Number.isInteger(e.orden) ? e.orden : 0;
  if (orden < -10000 || orden > 10000) l.errores.orden = 'El orden debe estar entre -10000 y 10000.';

  let slug: string | undefined;
  if (e.slug !== undefined && e.slug !== null && e.slug !== '') {
    if (typeof e.slug !== 'string' || e.slug.length > LIMITES.slug || !SLUG_VALIDO.test(e.slug)) {
      l.errores.slug = 'Solo minúsculas, números y guiones (ej. profesional-de-campo).';
    } else {
      slug = e.slug;
    }
  }

  const d = (e.data && typeof e.data === 'object' && !Array.isArray(e.data) ? e.data : {}) as Record<string, unknown>;

  const data: DatosConvocatoria = {
    title: l.texto(d.title, 'title', LIMITES.titulo, { requerido: true, unaLinea: true }),
    subTitle: '', location: '', area: '', contractType: '', salary: '', duration: '',
    antecedentes: '', objeto: '', alcance: '', supervisor: '', formaPago: '',
    documentos: [], principios: [], cronograma: [],
    postulacion: { emails: [], asunto: '', instrucciones: '' },
  };
  for (const campo of CAMPOS_CORTOS) data[campo] = l.texto(d[campo], campo, LIMITES.corto, { unaLinea: true });
  for (const campo of CAMPOS_LARGOS) data[campo] = l.texto(d[campo], campo, LIMITES.largo);

  for (const campo of LISTAS_POR_TIPO[tipo]) {
    (data as any)[campo] = l.listaTextos(d[campo], campo, LIMITES.elementosLista, LIMITES.elementoLista);
  }

  if (tipo === 'vacante') {
    const total = l.texto(d.totalValue, 'totalValue', 1000, { unaLinea: true });
    if (total) data.totalValue = total;
  } else {
    data.items = l.filas(d.items, 'items', LIMITES.filasItems, (f, p) => ({
      item: l.texto(f.item, `${p}.item`, 20, { unaLinea: true }),
      nombre: l.texto(f.nombre, `${p}.nombre`, LIMITES.elementoLista, { requerido: true, unaLinea: true }),
      unidad: l.texto(f.unidad, `${p}.unidad`, 100, { unaLinea: true }),
      cantidad: l.texto(f.cantidad, `${p}.cantidad`, 100, { unaLinea: true }),
    }));
  }

  data.cronograma = l.filas(d.cronograma, 'cronograma', LIMITES.filasCronograma, (f, p) => ({
    actividad: l.texto(f.actividad, `${p}.actividad`, 500, { requerido: true, unaLinea: true }),
    fecha: l.texto(f.fecha, `${p}.fecha`, 100, { unaLinea: true }),
    hora: l.texto(f.hora, `${p}.hora`, 100, { unaLinea: true }),
    lugar: l.texto(f.lugar, `${p}.lugar`, 1000, { unaLinea: true }),
  }));

  const post = (d.postulacion && typeof d.postulacion === 'object' && !Array.isArray(d.postulacion) ? d.postulacion : {}) as Record<string, unknown>;
  const emails = l.listaTextos(post.emails, 'postulacion.emails', LIMITES.correos, 254);
  emails.forEach((correo, i) => {
    if (!CORREO_VALIDO.test(correo)) l.errores[`postulacion.emails.${i}`] = `Correo inválido: ${correo}`;
  });
  data.postulacion = {
    emails: emails.map((c) => c.toLowerCase()),
    asunto: l.texto(post.asunto, 'postulacion.asunto', 500, { unaLinea: true }),
    instrucciones: l.texto(post.instrucciones, 'postulacion.instrucciones', 5000),
  };

  if (Object.keys(l.errores).length > 0) return { ok: false, errores: l.errores };
  return { ok: true, valor: { tipo, slug, activa, destacada, orden, data } };
}
