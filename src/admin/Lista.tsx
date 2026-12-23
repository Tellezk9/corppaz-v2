import { useEffect, useMemo, useState } from 'react';
import { api, type Resumen } from './api';
import { ir, mensajeError, textoPublicacion, type Avisar } from './util';
import { fechaCierre } from '../lib/texto';
import { marca } from './marca';
import { Cargador } from './Cargador';
import { IconoEstrella, IconoExterno, IconoMas } from './Iconos';

type Filtro = 'todas' | 'activas' | 'inactivas';

export function Lista({ avisar }: { avisar: Avisar }) {
  const [filas, setFilas] = useState<Resumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('activas');
  const [buscar, setBuscar] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);

  const cargar = () => {
    setError(null);
    api.listar().then((r) => setFilas(r.convocatorias)).catch((e) => setError(mensajeError(e)));
  };
  useEffect(cargar, []);

  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return (filas ?? []).filter(
      (f) =>
        (filtro === 'todas' || (filtro === 'activas') === f.activa) &&
        (!q || f.title?.toLowerCase().includes(q) || f.slug.includes(q))
    );
  }, [filas, filtro, buscar]);

  const cuenta = (activa: boolean) => (filas ?? []).filter((f) => f.activa === activa).length;

  async function cambiar(f: Resumen, cambios: { activa?: boolean; destacada?: boolean }) {
    setOcupado(f.id);
    try {
      const r = await api.estado(f.id, cambios);
      setFilas((prev) => prev?.map((x) => (x.id === f.id ? { ...x, activa: r.convocatoria.activa, destacada: r.convocatoria.destacada, actualizado: r.convocatoria.actualizado } : x)) ?? null);
      const que = cambios.activa === undefined ? (cambios.destacada ? 'Marcada como destacada' : 'Ya no es destacada') : cambios.activa ? 'Activada' : 'Desactivada';
      avisar(textoPublicacion(r.publicacion, `${que}: "${f.title}"`));
    } catch (e) {
      avisar({ tipo: 'error', texto: mensajeError(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function eliminar(f: Resumen) {
    const ok = window.confirm(
      `¿Eliminar "${f.title}"?\n\nDesaparece del sitio y del panel. Si solo quieres ocultarla, usa "Desactivar".\n(Queda una copia en el registro de cambios por si hay que recuperarla.)`
    );
    if (!ok) return;
    setOcupado(f.id);
    try {
      const r = await api.eliminar(f.id);
      setFilas((prev) => prev?.filter((x) => x.id !== f.id) ?? null);
      avisar(textoPublicacion(r.publicacion, `Eliminada: "${f.title}"`));
    } catch (e) {
      avisar({ tipo: 'error', texto: mensajeError(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function publicar() {
    setOcupado('publicar');
    try {
      avisar(textoPublicacion(await api.publicar(), 'Listo'));
    } catch (e) {
      avisar({ tipo: 'error', texto: mensajeError(e) });
    } finally {
      setOcupado(null);
    }
  }

  return (
    <section>
      <div className="encabezado">
        <img className="decoracion" src={marca.isotipo} alt="" aria-hidden="true" />
        <div>
          <span className="eyebrow">Panel de administración</span>
          <h1>Convocatorias y <span className="acento">vacantes</span></h1>
          <p className="intro">Crea, edita y publica las vacantes y solicitudes de cotización de corppaz.org/vacantes.</p>
        </div>
        <div className="acciones">
          <button className="btn btn-primario" onClick={() => ir('#/nueva/vacante')}><IconoMas /> Nueva vacante</button>
          <button className="btn btn-contorno" onClick={() => ir('#/nueva/cotizacion')}><IconoMas /> Nueva cotización</button>
        </div>
      </div>

      <div className="filtros">
        <div className="pestanas" role="tablist">
          {(['activas', 'inactivas', 'todas'] as Filtro[]).map((f) => (
            <button key={f} role="tab" aria-selected={filtro === f} className={filtro === f ? 'activa' : ''} onClick={() => setFiltro(f)}>
              {f === 'activas' ? `Activas (${cuenta(true)})` : f === 'inactivas' ? `Inactivas (${cuenta(false)})` : `Todas (${filas?.length ?? 0})`}
            </button>
          ))}
        </div>
        <input type="search" className="buscar" placeholder="Buscar por título…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar convocatoria" />
      </div>

      {error && (
        <div className="tarjeta">
          <p>{error}</p>
          <button className="btn" onClick={cargar}>Reintentar</button>
        </div>
      )}
      {!filas && !error && <Cargador chico texto="Cargando convocatorias…" />}

      {filas && visibles.length === 0 && <div className="tarjeta vacia">No hay convocatorias en esta vista.</div>}

      {visibles.length > 0 && (
        <ul className="lista">
          {visibles.map((f) => (
            <li key={f.id} className={`fila ${f.activa ? '' : 'fila-inactiva'}`} aria-busy={ocupado === f.id}>
              <div className="fila-info">
                <div className="fila-etiquetas">
                  <span className={`etiqueta etiqueta-${f.tipo}`}>{f.tipo === 'vacante' ? 'Vacante' : 'Cotización'}</span>
                  {f.destacada && <span className="etiqueta etiqueta-destacada"><IconoEstrella tam={12} llena /> Destacada</span>}
                  {!f.activa && <span className="etiqueta">Oculta</span>}
                </div>
                <a className="fila-titulo" href={`#/editar/${encodeURIComponent(f.id)}`}>{f.title || '(sin título)'}</a>
                <div className="fila-meta">
                  <span>Cierre: {fechaCierre(f.cronograma)}</span>
                  <span className="slug">/vacantes/{f.slug}/</span>
                </div>
              </div>
              <div className="fila-acciones">
                <label className="interruptor" title={f.activa ? 'Visible en el sitio' : 'Oculta del sitio'}>
                  <input type="checkbox" checked={f.activa} disabled={!!ocupado} onChange={(e) => cambiar(f, { activa: e.target.checked })} />
                  <span>{f.activa ? 'Activa' : 'Inactiva'}</span>
                </label>
                <button className="btn btn-chico" disabled={!!ocupado} onClick={() => cambiar(f, { destacada: !f.destacada })} title={f.destacada ? 'Quitar de destacadas' : 'Destacar en el listado'} aria-label={f.destacada ? 'Quitar de destacadas' : 'Destacar en el listado'} aria-pressed={f.destacada}>
                  <IconoEstrella tam={15} llena={f.destacada} />
                </button>
                <a className="btn btn-chico" href={`#/editar/${encodeURIComponent(f.id)}`}>Editar</a>
                <a className="btn btn-chico" href={`#/duplicar/${encodeURIComponent(f.id)}`} title="Crear una nueva a partir de esta">Duplicar</a>
                <a className="btn btn-chico" href={`/vacantes/${f.slug}/`} target="_blank" rel="noopener">Ver <IconoExterno tam={14} /></a>
                <button className="btn btn-chico btn-peligro" disabled={!!ocupado} onClick={() => eliminar(f)}>Eliminar</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="pie-lista">
        <p className="tenue">
          Cada vez que guardas, el sitio se actualiza solo en 1 a 3 minutos. Si algo no aparece, usa este botón:
        </p>
        <button className="btn" disabled={ocupado === 'publicar'} onClick={publicar}>
          {ocupado === 'publicar' ? 'Publicando…' : 'Publicar ahora'}
        </button>
      </div>
    </section>
  );
}
