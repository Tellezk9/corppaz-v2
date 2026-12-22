// Pinta los datos del formulario sobre la página plantilla (/admin/plantilla/<tipo>/) dentro del iframe.
// Usa los mismos ids y las mismas funciones (src/lib/html.ts, src/lib/texto.ts) que las páginas
// reales de src/components/convocatorias, así la vista previa sale igual al sitio.
// Todo el texto pasa por textContent o por funciones que escapan el HTML.

import { cleanText, fechaCierre, valorTotalCorto } from '../lib/texto';
import { enlacesCorreo, filasItems, formato, lista, valorTotalHtml } from '../lib/html';
import type { DatosConvocatoria, Tipo } from '../lib/admin/esquema';

const LISTAS: [campo: keyof DatosConvocatoria, seccion: string, ul: string][] = [
  ['actividades', 'sec-actividades', 'list-actividades'],
  ['productos', 'sec-productos', 'list-productos'],
  ['perfil', 'sec-perfil', 'list-perfil'],
  ['criterios', 'sec-criterios', 'list-criterios'],
  ['requisitosCotizacion', 'sec-requisitos', 'list-requisitos'],
  ['documentos', 'sec-documentos', 'list-documentos'],
  ['principios', 'sec-principios', 'list-principios'],
];

export function pintarVistaPrevia(doc: Document, tipo: Tipo, d: DatosConvocatoria) {
  const $ = (id: string) => doc.getElementById(id);
  const texto = (id: string, valor?: string) => {
    const el = $(id);
    if (el) el.textContent = valor ?? '';
  };
  const html = (id: string, valor: string) => {
    const el = $(id);
    if (el) el.innerHTML = valor;
  };
  const mostrar = (id: string, si: boolean, display = '') => {
    const el = $(id);
    if (el) el.style.display = si ? display : 'none';
  };

  texto('v-title', d.title || 'Sin título');
  texto('v-subtitle', d.subTitle);
  for (const [id, campo] of [['location', d.location], ['area', d.area], ['contract', d.contractType]] as const) {
    texto(`meta-${id}`, campo);
    texto(`summary-${id}`, campo);
  }
  texto('summary-salary', d.salary);
  texto('summary-duration', d.duration);
  texto('summary-deadline', fechaCierre(d.cronograma));

  for (const campo of ['antecedentes', 'objeto', 'alcance', 'supervisor', 'formaPago'] as const) {
    const id = campo === 'formaPago' ? 'v-forma-pago' : `v-${campo}`;
    html(id, formato(cleanText(d[campo])));
  }

  for (const [campo, seccion, ul] of LISTAS) {
    const items = (d[campo] as string[] | undefined) ?? [];
    mostrar(seccion, items.length > 0);
    html(ul, lista(items));
  }

  if (tipo === 'cotizacion') {
    mostrar('sec-items', (d.items?.length ?? 0) > 0);
    html('table-items-body', filasItems(d.items));
  } else {
    const total = d.totalValue ?? '';
    mostrar('v-total-value', !!total, 'block');
    html('v-total-value', valorTotalHtml(total));
    mostrar('summary-total-val-row', !!total, 'block');
    texto('summary-total-val', valorTotalCorto(total) ?? '');
  }

  const p = d.postulacion;
  mostrar('sec-instrucciones', !!p.instrucciones, 'block');
  texto('v-instrucciones-content', p.instrucciones);
  html('postulacion-emails', enlacesCorreo(p.emails));
  texto('postulacion-asunto', p.asunto);

  const boton = $('btn-apply-email');
  if (boton) {
    boton.dataset.emails = JSON.stringify(p.emails);
    boton.dataset.asunto = p.asunto;
    boton.dataset.title = d.title;
  }
}
