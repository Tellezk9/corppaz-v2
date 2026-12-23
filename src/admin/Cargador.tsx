import { marca } from './marca';

/** Pantalla de carga con el logo (el mismo marcado que trae src/pages/admin/index.astro antes de que cargue el JS). */
export function Cargador({ texto = 'Cargando panel…', chico = false }: { texto?: string; chico?: boolean }) {
  return (
    <div className={`cargador ${chico ? 'cargador-chico' : ''}`} role="status" aria-live="polite">
      {!chico && <img src={marca.logo} alt="CORPPAZ" className="cargador-logo" />}
      <div className="cargador-barra" aria-hidden="true"><span /></div>
      <p>{texto}</p>
    </div>
  );
}
