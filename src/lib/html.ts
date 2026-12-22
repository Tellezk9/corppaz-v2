// Fragmentos HTML de las páginas de convocatorias.
// Los usan las páginas públicas (en el build) y la vista previa del panel /admin (en el navegador),
// así las dos muestran exactamente lo mismo.
//
// Seguridad: todo texto que viene de la base de datos se escapa. El único formato permitido
// es la negrita: **texto** (o <strong>texto</strong> en datos antiguos).

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa un texto para usarlo dentro de HTML (contenido o atributo). */
export function escapar(valor: unknown): string {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Texto escapado + negritas (**texto**). */
export function formato(valor: unknown): string {
  return escapar(valor)
    .replace(/&lt;(\/?)strong&gt;/gi, '<$1strong>')
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
}

/** <li> de una lista (mismo marcado que generaba antes el script con innerHTML). */
export function lista(items?: unknown[]): string {
  return (items ?? []).map((item) => `<li>${formato(item)}</li>`).join('');
}

export type FilaItem = { item: string | number; nombre: string; unidad: string; cantidad: string | number };

/** Filas de la tabla de elementos de una cotización. */
export function filasItems(items?: FilaItem[]): string {
  return (items ?? []).map((it) => `
          <tr>
            <td class="td-item-num" style="text-align: center;">${formato(it.item)}</td>
            <td class="td-item-name">${formato(it.nombre)}</td>
            <td style="text-align: center;"><span class="unit-badge">${formato(it.unidad)}</span></td>
            <td style="text-align: center;"><span class="qty-badge">${formato(it.cantidad)}</span></td>
          </tr>
        `).join('');
}

/** Enlaces mailto de la caja "¿Cómo postularse?". */
export function enlacesCorreo(emails?: string[]): string {
  return (emails ?? []).map((m) => `
        <a href="mailto:${escapar(m)}">${escapar(m)}</a>
      `).join('');
}

/** Contenido de la caja "Valor total" de una vacante. */
export function valorTotalHtml(totalValue?: string): string {
  return `<strong>Valor total:</strong> ${formato(totalValue)}`;
}
