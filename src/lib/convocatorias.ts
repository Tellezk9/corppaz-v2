// Lectura de convocatorias desde D1 en tiempo de build.
//
// - Con CF_ACCOUNT_ID, D1_DATABASE_ID y CF_API_TOKEN definidas (build de Cloudflare Pages)
//   se consulta la D1 remota por el API REST de Cloudflare.
// - En local, sin ninguna de esas variables, se usa la D1 local de wrangler (.wrangler/state),
//   la misma que llenan `npm run db:migrate:local` y `npm run db:seed:local`.
// - Si falta alguna (en Cloudflare Pages, o en local con solo una parte definida),
//   el build falla diciendo cuáles faltan.
//
// Devuelve los objetos con la misma forma que tenía vacantesData.js
// (id, isActive, highlighted, isV2 + el contenido guardado en `data`),
// para que las plantillas no tengan que cambiar.

export type Convocatoria = {
  id: string;
  /** Parte de la URL: /vacantes/<slug>/ */
  slug: string;
  tipo: 'vacante' | 'cotizacion';
  isActive: boolean;
  highlighted: boolean;
  isV2: boolean;
  orden: number;
  [campo: string]: any;
};

type Fila = {
  id: string;
  slug: string | null;
  tipo: 'vacante' | 'cotizacion';
  activa: number;
  destacada: number;
  orden: number;
  data: string;
};

const SQL = 'SELECT id, slug, tipo, activa, destacada, orden, data FROM convocatorias ORDER BY orden, creado DESC';

async function filasRemotas(accountId: string, databaseId: string, token: string): Promise<Fila[]> {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql: SQL }),
    }
  );
  const json: any = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const detalle = json?.errors?.map((e: any) => e.message).join('; ') || res.statusText;
    throw new Error(`No se pudieron leer las convocatorias de D1 (${res.status}): ${detalle}`);
  }
  return json.result[0].results as Fila[];
}

async function filasLocales(): Promise<Fila[]> {
  const { getPlatformProxy } = await import('wrangler');
  const proxy = await getPlatformProxy<{ DB: any }>();
  try {
    const { results } = await proxy.env.DB.prepare(SQL).all();
    return results as Fila[];
  } finally {
    await proxy.dispose();
  }
}

const VARIABLES_REMOTAS = ['CF_ACCOUNT_ID', 'D1_DATABASE_ID', 'CF_API_TOKEN'] as const;

let cache: Promise<Convocatoria[]> | undefined;

export function getConvocatorias(): Promise<Convocatoria[]> {
  cache ??= (async () => {
    const { CF_ACCOUNT_ID, D1_DATABASE_ID, CF_API_TOKEN } = process.env;
    const faltantes = VARIABLES_REMOTAS.filter((nombre) => !process.env[nombre]);
    const usarRemota = faltantes.length < VARIABLES_REMOTAS.length; // hay al menos una definida

    // En Cloudflare Pages siempre se lee la D1 remota; en local, solo si están las tres variables.
    if ((process.env.CF_PAGES || usarRemota) && faltantes.length > 0) {
      throw new Error(
        `Faltan variables para leer las convocatorias de D1: ${faltantes.join(', ')}. ` +
          'En Cloudflare Pages se configuran en Settings → Variables and Secrets (Production y Preview).'
      );
    }

    const filas =
      CF_ACCOUNT_ID && D1_DATABASE_ID && CF_API_TOKEN
        ? await filasRemotas(CF_ACCOUNT_ID, D1_DATABASE_ID, CF_API_TOKEN)
        : await filasLocales();

    return filas.map((f) => ({
      ...JSON.parse(f.data),
      id: f.id,
      slug: f.slug || f.id,
      tipo: f.tipo,
      isActive: f.activa === 1,
      highlighted: f.destacada === 1,
      isV2: f.tipo === 'cotizacion',
      orden: f.orden,
    }));
  })();
  return cache;
}
