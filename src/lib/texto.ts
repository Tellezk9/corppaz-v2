// Utilidades de texto compartidas por las páginas de convocatorias.
// Mismo comportamiento que tenían los scripts de vacante-detalle(.v2).astro,
// ahora ejecutado en el build para que el contenido salga en el HTML.

/** Une líneas cortadas, respeta párrafos (línea en blanco) y viñetas (✓, -, •, *, números). */
export function cleanText(text?: string): string {
  if (!text) return '';

  const normalized = text
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const lines = normalized.split('\n');
  let result = '';

  for (let i = 0; i < lines.length; i++) {
    const currentLine = lines[i].trim();
    if (!currentLine) {
      if (result && !result.endsWith('\n\n')) {
        result += '\n\n';
      }
      continue;
    }

    if (result) {
      if (result.endsWith('\n\n')) {
        result += currentLine;
      } else {
        const startsWithBullet = /^[✓\-•\*\u2713\d]/.test(currentLine);
        if (startsWithBullet) {
          result += '\n' + currentLine;
        } else {
          result += ' ' + currentLine;
        }
      }
    } else {
      result += currentLine;
    }
  }

  return result.replace(/[ ]{2,}/g, ' ').trim();
}

/** "28 diciembre 2026 (10:00 am)" a partir del cronograma, o "Ver cronograma". */
export function fechaCierre(cronograma?: { actividad: string; fecha: string; hora: string }[]): string {
  const cierre = cronograma?.find(
    (c) => c.actividad.toLowerCase().includes('cierre') || c.actividad.toLowerCase().includes('recepción')
  );
  return cierre ? `${cierre.fecha} (${cierre.hora})` : 'Ver cronograma';
}

/** "VEINTIÚN MILLONES ... ($21.000.000) ..." -> "$21.000.000 COP". */
export function valorTotalCorto(totalVal?: string): string | null {
  if (!totalVal) return null;
  const match = totalVal.match(/\(\$([^)]+)\)/);
  if (match && match[1]) {
    return `$${match[1].replace('$', '')} COP`;
  }
  return totalVal;
}

/** Texto plano corto para <meta name="description">. */
export function resumen(text?: string, max = 155): string {
  const plano = cleanText(text).replace(/<[^>]+>/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  if (plano.length <= max) return plano;
  return plano.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}
