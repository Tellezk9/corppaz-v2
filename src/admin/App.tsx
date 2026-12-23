// Panel de convocatorias (corppaz.org/admin). Navegación por #hash para que "atrás" y recargar funcionen:
//   #/                  lista
//   #/nueva/vacante     nueva vacante (también #/nueva/cotizacion)
//   #/editar/<id>       editar
//   #/duplicar/<id>     nueva a partir de una existente

import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api';
import { mensajeError, type Aviso, type Avisar } from './util';
import { leerMarca, marca } from './marca';
import { Cargador } from './Cargador';
import { IconoCerrar, IconoExterno } from './Iconos';
import { Lista } from './Lista';
import { Editor } from './Editor';
import type { Tipo } from '../lib/admin/esquema';

type Ruta =
  | { vista: 'lista' }
  | { vista: 'nueva'; tipo: Tipo }
  | { vista: 'editar'; id: string }
  | { vista: 'duplicar'; id: string };

function leerRuta(): Ruta {
  const [, accion, valor] = location.hash.replace(/^#\/?/, '/').split('/');
  if (accion === 'nueva' && (valor === 'vacante' || valor === 'cotizacion')) return { vista: 'nueva', tipo: valor };
  if ((accion === 'editar' || accion === 'duplicar') && valor) return { vista: accion, id: decodeURIComponent(valor) };
  return { vista: 'lista' };
}

function App() {
  const [ruta, setRuta] = useState<Ruta>(leerRuta);
  const [email, setEmail] = useState<string | null>(null);
  const [errorSesion, setErrorSesion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    const alCambiar = () => {
      setRuta(leerRuta());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  useEffect(() => {
    api.yo().then((r) => setEmail(r.email)).catch((e) => setErrorSesion(mensajeError(e)));
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.tipo === 'error' ? 12000 : 8000);
    return () => clearTimeout(t);
  }, [aviso]);

  const avisar = useCallback<Avisar>((a) => setAviso(a), []);

  if (errorSesion) {
    return (
      <div className="pantalla-centro">
        <div className="tarjeta tarjeta-centro">
          <img src={marca.logo} alt="CORPPAZ" height={36} className="logo-carga" />
          <h1>Panel de <span className="acento">convocatorias</span></h1>
          <p>{errorSesion}</p>
          <button className="btn btn-primario" onClick={() => location.reload()}>Recargar</button>
        </div>
      </div>
    );
  }
  if (!email) return <Cargador />;

  return (
    <>
      <header className="barra">
        <div className="barra-pildora">
          <a href="#/" className="marca" aria-label="Panel de convocatorias — inicio">
            <img src={marca.logo} alt="CORPPAZ" height={36} className="marca-logo" />
            <span className="marca-texto">Panel de convocatorias</span>
          </a>
          <div className="barra-derecha">
            <span className="usuario" title="Sesión iniciada">{email}</span>
            <a href="/vacantes" target="_blank" rel="noopener" className="btn btn-contorno btn-chico">Ver sitio <IconoExterno tam={14} /></a>
            <a href="/cdn-cgi/access/logout" className="btn btn-fantasma btn-chico">Salir</a>
          </div>
        </div>
      </header>

      {aviso && (
        <div className={`aviso aviso-${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
          <span>{aviso.texto}</span>
          <button className="aviso-cerrar" onClick={() => setAviso(null)} aria-label="Cerrar aviso"><IconoCerrar tam={18} /></button>
        </div>
      )}

      <main className="contenido">
        {ruta.vista === 'lista' && <Lista avisar={avisar} />}
        {ruta.vista === 'nueva' && <Editor key={`nueva-${ruta.tipo}`} modo={{ tipo: 'nueva', tipoConvocatoria: ruta.tipo }} avisar={avisar} />}
        {ruta.vista === 'editar' && <Editor key={`editar-${ruta.id}`} modo={{ tipo: 'editar', id: ruta.id }} avisar={avisar} />}
        {ruta.vista === 'duplicar' && <Editor key={`duplicar-${ruta.id}`} modo={{ tipo: 'duplicar', id: ruta.id }} avisar={avisar} />}
      </main>
    </>
  );
}

export function montar(elemento: HTMLElement) {
  leerMarca(elemento);
  createRoot(elemento).render(<App />);
}
