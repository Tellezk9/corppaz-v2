// Estado del formulario del panel y su conversión desde/hacia los datos guardados en D1.
// Las listas se editan como texto (un elemento por línea); las tablas, como filas.

import { LISTAS_POR_TIPO, type DatosConvocatoria, type FilaCronograma, type Item, type Tipo } from '../lib/admin/esquema';
import type { Completa } from './api';

export type CampoLista = 'actividades' | 'productos' | 'perfil' | 'criterios' | 'requisitosCotizacion' | 'documentos' | 'principios';

export type Formulario = {
  id?: string;
  actualizado?: string;
  tipo: Tipo;
  slug: string;
  slugEditado: boolean;
  activa: boolean;
  destacada: boolean;
  orden: number;
  title: string;
  subTitle: string;
  location: string;
  area: string;
  contractType: string;
  salary: string;
  duration: string;
  totalValue: string;
  antecedentes: string;
  objeto: string;
  alcance: string;
  supervisor: string;
  formaPago: string;
  listas: Record<CampoLista, string>;
  items: Item[];
  cronograma: FilaCronograma[];
  emails: string;
  asunto: string;
  instrucciones: string;
};

const negritas = (t: unknown) => String(t ?? '').replace(/<(\/?)strong>/gi, '**');

const listasVacias = (): Record<CampoLista, string> => ({
  actividades: '', productos: '', perfil: '', criterios: '', requisitosCotizacion: '', documentos: '', principios: '',
});

export function formularioNuevo(tipo: Tipo): Formulario {
  return {
    tipo,
    slug: '',
    slugEditado: false,
    activa: true,
    destacada: false,
    orden: 0,
    title: '',
    subTitle: '',
    location: 'Resguardo Indígena Catalaura – Tibú, Norte de Santander',
    area: tipo === 'cotizacion' ? 'Adquisiciones / Suministros' : '',
    contractType: tipo === 'cotizacion' ? 'Contrato de Suministro / Compraventa' : 'Contrato de prestación de servicios',
    salary: '',
    duration: '',
    totalValue: '',
    antecedentes: '',
    objeto: '',
    alcance: '',
    supervisor: '',
    formaPago: '',
    listas: listasVacias(),
    items: [],
    cronograma: [
      { actividad: 'Publicación de la convocatoria', fecha: '', hora: '', lugar: '' },
      { actividad: 'Cierre y recepción de propuestas', fecha: '', hora: '', lugar: '' },
      { actividad: 'Publicación de resultados', fecha: '', hora: '', lugar: '' },
    ],
    emails: 'corporaciontodosporlapaz@gmail.com',
    asunto: '',
    instrucciones: '',
  };
}

export function formularioDesde(c: Completa): Formulario {
  const d = c.data;
  const listas = listasVacias();
  for (const campo of LISTAS_POR_TIPO[c.tipo] as CampoLista[]) {
    listas[campo] = ((d[campo] as string[] | undefined) ?? []).map(negritas).join('\n');
  }
  return {
    id: c.id,
    actualizado: c.actualizado,
    tipo: c.tipo,
    slug: c.slug,
    slugEditado: true,
    activa: c.activa,
    destacada: c.destacada,
    orden: c.orden,
    title: d.title ?? '',
    subTitle: d.subTitle ?? '',
    location: d.location ?? '',
    area: d.area ?? '',
    contractType: d.contractType ?? '',
    salary: d.salary ?? '',
    duration: d.duration ?? '',
    totalValue: d.totalValue ?? '',
    antecedentes: negritas(d.antecedentes),
    objeto: negritas(d.objeto),
    alcance: negritas(d.alcance),
    supervisor: negritas(d.supervisor),
    formaPago: negritas(d.formaPago),
    listas,
    items: (d.items ?? []).map((it) => ({
      item: String(it.item ?? ''),
      nombre: negritas(it.nombre),
      unidad: String(it.unidad ?? ''),
      cantidad: String(it.cantidad ?? ''),
    })),
    cronograma: (d.cronograma ?? []).map((f) => ({
      actividad: f.actividad ?? '',
      fecha: f.fecha ?? '',
      hora: f.hora ?? '',
      lugar: f.lugar ?? '',
    })),
    emails: (d.postulacion?.emails ?? []).join('\n'),
    asunto: d.postulacion?.asunto ?? '',
    instrucciones: d.postulacion?.instrucciones ?? '',
  };
}

const lineas = (t: string) => t.split('\n').map((l) => l.trim()).filter(Boolean);

/** Datos tal como se guardan (y como los recibe la vista previa). */
export function datosDe(f: Formulario): DatosConvocatoria {
  const d: DatosConvocatoria = {
    title: f.title.trim(),
    subTitle: f.subTitle,
    location: f.location,
    area: f.area,
    contractType: f.contractType,
    salary: f.salary,
    duration: f.duration,
    antecedentes: f.antecedentes,
    objeto: f.objeto,
    alcance: f.alcance,
    supervisor: f.supervisor,
    formaPago: f.formaPago,
    documentos: [],
    principios: [],
    cronograma: f.cronograma.filter((c) => c.actividad.trim() || c.fecha.trim() || c.hora.trim() || c.lugar.trim()),
    postulacion: {
      emails: lineas(f.emails.replace(/[,;]/g, '\n')),
      asunto: f.asunto,
      instrucciones: f.instrucciones,
    },
  };
  for (const campo of LISTAS_POR_TIPO[f.tipo] as CampoLista[]) (d as any)[campo] = lineas(f.listas[campo]);
  if (f.tipo === 'vacante') {
    if (f.totalValue.trim()) d.totalValue = f.totalValue;
  } else {
    d.items = f.items.filter((it) => it.item.trim() || it.nombre.trim() || it.unidad.trim() || it.cantidad.trim());
  }
  return d;
}

/** Cuerpo que se envía al API. */
export function cuerpoDe(f: Formulario) {
  return {
    tipo: f.tipo,
    slug: f.slug || undefined,
    activa: f.activa,
    destacada: f.destacada,
    orden: f.orden,
    actualizado: f.actualizado,
    data: datosDe(f),
  };
}

/**
 * Filas pegadas desde Excel / Word / Google Sheets (columnas separadas por tabulador).
 * 4 columnas: # | descripción | unidad | cantidad. 3 columnas: descripción | unidad | cantidad (se numera solo).
 * Se salta la fila de encabezados si la hay.
 */
export function itemsDesdeTexto(texto: string, desde: number): Item[] {
  const filas = texto
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.split('\t').map((c) => c.trim()))
    .filter((cols) => cols.some(Boolean));
  if (filas.length && /descrip|unidad|cantidad|ítem|item/i.test(filas[0].join(' ')) && !/^\d/.test(filas[0][0])) filas.shift();

  let n = desde;
  return filas.map((cols) => {
    if (cols.length >= 4) return { item: cols[0], nombre: cols[1], unidad: cols[2], cantidad: cols.slice(3).join(' ') };
    n += 1;
    if (cols.length === 3) return { item: String(n), nombre: cols[0], unidad: cols[1], cantidad: cols[2] };
    if (cols.length === 2) return { item: String(n), nombre: cols[0], unidad: '', cantidad: cols[1] };
    return { item: String(n), nombre: cols[0], unidad: '', cantidad: '' };
  });
}
