import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type ReactNode } from 'react';
import { api } from './api';
import { ir, mensajeError, textoPublicacion, type Avisar } from './util';
import { cuerpoDe, datosDe, formularioDesde, formularioNuevo, itemsDesdeTexto, type CampoLista, type Formulario } from './formulario';
import { pintarVistaPrevia } from './vistaPrevia';
import { crearSlug, LIMITES, validarConvocatoria, type DatosConvocatoria, type FilaCronograma, type Item, type Tipo } from '../lib/admin/esquema';
import { ErrorApi } from './api';
import { Cargador } from './Cargador';
import { IconoBajar, IconoCerrar, IconoMas, IconoSubir, IconoVolver } from './Iconos';

type Modo = { tipo: 'nueva'; tipoConvocatoria: Tipo } | { tipo: 'editar'; id: string } | { tipo: 'duplicar'; id: string };
type Errores = Record<string, string>;

// Textos de cada campo según el tipo (los mismos títulos que se ven en la página pública).
const ETIQUETAS: Record<Tipo, Record<string, string>> = {
  vacante: {
    title: 'Cargo (título)', subTitle: 'Subtítulo', salary: 'Honorarios', duration: 'Duración', contractType: 'Tipo de contrato',
    antecedentes: 'Contexto y antecedentes', objeto: 'Objetivo de la contratación', alcance: 'Alcance del trabajo',
    actividades: '¿A qué retos te enfrentarás? (actividades)', productos: 'Entregables y productos esperados',
    perfil: 'Perfil y requisitos', criterios: 'Criterios de selección', documentos: 'Documentación para postularse',
    principios: 'Compromiso y principios éticos (PEAS)', supervisor: 'Supervisión', formaPago: 'Esquema de pago',
  },
  cotizacion: {
    title: 'Título', subTitle: 'Subtítulo', salary: 'Presupuesto / valor', duration: 'Plazo de entrega', contractType: 'Modalidad',
    antecedentes: 'Contexto y antecedentes', objeto: 'Objeto del suministro', alcance: 'Alcance de la contratación',
    requisitosCotizacion: 'Requisitos de presentación de propuestas', documentos: 'Documentación requerida de proponentes',
    principios: 'Compromiso de calidad y principios éticos (PEAS)', supervisor: 'Supervisión y control de calidad', formaPago: 'Forma de pago',
  },
};
const ETIQUETAS_COMUNES: Record<string, string> = {
  location: 'Ubicación', area: 'Área', totalValue: 'Valor total del contrato', items: 'Tabla de elementos', cronograma: 'Cronograma',
  'postulacion.emails': 'Correos de postulación', 'postulacion.asunto': 'Asunto del correo', 'postulacion.instrucciones': 'Instrucciones', slug: 'Dirección web', orden: 'Orden',
};

export function Editor({ modo, avisar }: { modo: Modo; avisar: Avisar }) {
  const [form, setForm] = useState<Formulario | null>(modo.tipo === 'nueva' ? formularioNuevo(modo.tipoConvocatoria) : null);
  const [original, setOriginal] = useState<string>(() => (form ? JSON.stringify(cuerpoDe(form)) : ''));
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [guardando, setGuardando] = useState(false);
  const [editarSlug, setEditarSlug] = useState(false);

  useEffect(() => {
    if (modo.tipo === 'nueva') return;
    api
      .obtener(modo.id)
      .then(({ convocatoria }) => {
        let f = formularioDesde(convocatoria);
        if (modo.tipo === 'duplicar') {
          f = { ...f, id: undefined, actualizado: undefined, slug: '', slugEditado: false, activa: false, destacada: false, title: `Copia de ${f.title}` };
          f.slug = crearSlug(f.title);
          setOriginal('');
        } else {
          setOriginal(JSON.stringify(cuerpoDe(f)));
        }
        setForm(f);
      })
      .catch((e) => setErrorCarga(mensajeError(e)));
  }, []);

  const cuerpo = useMemo(() => (form ? cuerpoDe(form) : null), [form]);
  const sinGuardar = !!cuerpo && JSON.stringify(cuerpo) !== original;

  useEffect(() => {
    if (!sinGuardar) return;
    const avisarSalida = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisarSalida);
    return () => window.removeEventListener('beforeunload', avisarSalida);
  }, [sinGuardar]);

  if (errorCarga) {
    return (
      <div className="tarjeta">
        <p>{errorCarga}</p>
        <a className="btn" href="#/"><IconoVolver /> Volver a la lista</a>
      </div>
    );
  }
  if (!form || !cuerpo) return <Cargador chico texto="Cargando convocatoria…" />;

  const tipo = form.tipo;
  const etiqueta = (campo: string) => ETIQUETAS[tipo][campo] ?? ETIQUETAS_COMUNES[campo] ?? campo;
  const cambiar = (cambios: Partial<Formulario>) =>
    setForm((f) => {
      if (!f) return f;
      const nuevo = { ...f, ...cambios };
      if (cambios.title !== undefined && !nuevo.slugEditado) nuevo.slug = crearSlug(cambios.title);
      return nuevo;
    });
  const cambiarLista = (campo: CampoLista, valor: string) => setForm((f) => (f ? { ...f, listas: { ...f.listas, [campo]: valor } } : f));
  const err = (campo: string) => errores[campo];
  const errDentro = (prefijo: string) => Object.entries(errores).filter(([k]) => k === prefijo || k.startsWith(`${prefijo}.`));

  function volver() {
    if (sinGuardar && !window.confirm('Tienes cambios sin guardar. ¿Salir de todas formas?')) return;
    setOriginal(JSON.stringify(cuerpo));
    ir('#/');
  }

  async function guardar() {
    if (!form || !cuerpo) return;
    const local = validarConvocatoria(cuerpo);
    if (!local.ok) {
      setErrores(local.errores);
      avisar({ tipo: 'error', texto: 'Revisa los campos marcados en rojo.' });
      return;
    }
    setErrores({});
    setGuardando(true);
    try {
      const r = form.id ? await api.guardar(form.id, cuerpo) : await api.crear(cuerpo);
      const f = formularioDesde(r.convocatoria);
      setForm(f);
      setOriginal(JSON.stringify(cuerpoDe(f)));
      setEditarSlug(false);
      if (!form.id) history.replaceState(null, '', `#/editar/${encodeURIComponent(r.convocatoria.id)}`);
      avisar(textoPublicacion(r.publicacion, form.activa ? 'Guardado' : 'Guardado (está inactiva, no se muestra en el sitio)'));
    } catch (e) {
      if (e instanceof ErrorApi && e.errores) setErrores(e.errores);
      avisar({ tipo: 'error', texto: mensajeError(e) });
    } finally {
      setGuardando(false);
    }
  }

  const titulo = form.id ? form.title || '(sin título)' : tipo === 'vacante' ? 'Nueva vacante' : 'Nueva solicitud de cotización';

  return (
    <div className="editor">
      <div className="editor-barra">
        <button className="btn btn-chico" onClick={volver}><IconoVolver /> Volver</button>
        <div className="editor-titulo">
          <span className={`etiqueta etiqueta-${tipo}`}>{tipo === 'vacante' ? 'Vacante' : 'Cotización'}</span>
          <strong>{titulo}</strong>
          {sinGuardar && <span className="sin-guardar">• Cambios sin guardar</span>}
        </div>
        <button className="btn btn-primario" onClick={guardar} disabled={guardando || (!sinGuardar && !!form.id)}>
          {guardando ? 'Guardando…' : 'Guardar y publicar'}
        </button>
      </div>

      {Object.keys(errores).length > 0 && (
        <div className="errores-resumen" role="alert">
          <strong>No se pudo guardar. Revisa:</strong>
          <ul>
            {Object.entries(errores).map(([k, v]) => (
              <li key={k}>{nombreError(k, etiqueta)}: {v}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="editor-cuerpo">
        <form className="editor-form" onSubmit={(e) => { e.preventDefault(); guardar(); }} noValidate>
          <Seccion titulo="Datos principales">
            <Campo etiqueta={etiqueta('title')} error={err('title')} requerido>
              <input value={form.title} maxLength={LIMITES.titulo} onChange={(e) => cambiar({ title: e.target.value })} placeholder={tipo === 'vacante' ? 'Ej. Profesional de Acompañamiento Comercial' : 'Ej. TDR - Adquisición de Motores Fuera de Borda'} />
            </Campo>

            <div className="slug">
              <span className="tenue">Dirección:</span> <code>corppaz.org/vacantes/{form.slug || '…'}/</code>
              {!editarSlug && (
                <button type="button" className="enlace" onClick={() => setEditarSlug(true)}>cambiar</button>
              )}
            </div>
            {editarSlug && (
              <Campo etiqueta="Dirección web" error={err('slug')} ayuda={form.id ? 'Ojo: si cambias la dirección, los enlaces que ya se compartieron (Google, WhatsApp…) dejarán de funcionar.' : 'Solo minúsculas, números y guiones.'}>
                <input value={form.slug} maxLength={LIMITES.slug} onChange={(e) => cambiar({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'), slugEditado: true })} />
              </Campo>
            )}

            <Campo etiqueta={etiqueta('subTitle')} error={err('subTitle')}>
              <input value={form.subTitle} maxLength={LIMITES.corto} onChange={(e) => cambiar({ subTitle: e.target.value })} />
            </Campo>
            <div className="dos-columnas">
              <Campo etiqueta={etiqueta('location')} error={err('location')}>
                <input value={form.location} maxLength={LIMITES.corto} onChange={(e) => cambiar({ location: e.target.value })} />
              </Campo>
              <Campo etiqueta={etiqueta('area')} error={err('area')}>
                <input value={form.area} maxLength={LIMITES.corto} onChange={(e) => cambiar({ area: e.target.value })} placeholder="Ej. Comercial / Mercadeo" />
              </Campo>
              <Campo etiqueta={etiqueta('contractType')} error={err('contractType')}>
                <input value={form.contractType} maxLength={LIMITES.corto} onChange={(e) => cambiar({ contractType: e.target.value })} />
              </Campo>
              <Campo etiqueta={etiqueta('salary')} error={err('salary')}>
                <input value={form.salary} maxLength={LIMITES.corto} onChange={(e) => cambiar({ salary: e.target.value })} placeholder={tipo === 'vacante' ? 'Ej. $3.500.000 COP mensual' : 'Ej. Según propuesta'} />
              </Campo>
              <Campo etiqueta={etiqueta('duration')} error={err('duration')}>
                <input value={form.duration} maxLength={LIMITES.corto} onChange={(e) => cambiar({ duration: e.target.value })} />
              </Campo>
              {tipo === 'vacante' && (
                <Campo etiqueta={etiqueta('totalValue')} error={err('totalValue')} ayuda="Opcional. Ej. VEINTIÚN MILLONES DE PESOS M/CTE ($21.000.000)…">
                  <input value={form.totalValue} maxLength={1000} onChange={(e) => cambiar({ totalValue: e.target.value })} />
                </Campo>
              )}
            </div>
          </Seccion>

          <Seccion titulo="Visibilidad">
            <label className="casilla">
              <input type="checkbox" checked={form.activa} onChange={(e) => cambiar({ activa: e.target.checked })} />
              <span><strong>Activa</strong>: se muestra en corppaz.org/vacantes</span>
            </label>
            <label className="casilla">
              <input type="checkbox" checked={form.destacada} onChange={(e) => cambiar({ destacada: e.target.checked })} />
              <span><strong>Destacada</strong></span>
            </label>
            <Campo etiqueta="Orden en el listado" error={err('orden')} ayuda="Las de número menor salen primero. Con el mismo número, la más nueva primero.">
              <input type="number" className="corto" value={form.orden} min={-10000} max={10000} step={1} onChange={(e) => cambiar({ orden: Math.trunc(Number(e.target.value) || 0) })} />
            </Campo>
          </Seccion>

          <Seccion titulo="Descripción" ayuda="Para poner algo en negrita, enciérralo entre dos asteriscos: **así**. Deja una línea en blanco para separar párrafos.">
            {(['antecedentes', 'objeto', 'alcance'] as const).map((campo) => (
              <Campo key={campo} etiqueta={etiqueta(campo)} error={err(campo)}>
                <textarea rows={5} value={form[campo]} maxLength={LIMITES.largo} onChange={(e) => cambiar({ [campo]: e.target.value })} />
              </Campo>
            ))}
          </Seccion>

          {tipo === 'cotizacion' && (
            <Seccion titulo="Especificaciones técnicas (tabla)" ayuda="Copia las filas desde Excel o Word y pégalas en cualquier celda: se llenan solas. Columnas: # · Descripción · Unidad · Cantidad.">
              <TablaItems items={form.items} onChange={(items) => cambiar({ items })} errores={errDentro('items')} />
            </Seccion>
          )}

          <Seccion titulo="Listas" ayuda="Un elemento por línea. Las listas vacías no se muestran en la página.">
            {((tipo === 'vacante' ? ['actividades', 'productos', 'perfil', 'criterios', 'documentos', 'principios'] : ['requisitosCotizacion', 'documentos', 'principios']) as CampoLista[]).map((campo) => (
              <CampoLista key={campo} etiqueta={etiqueta(campo)} valor={form.listas[campo]} onChange={(v) => cambiarLista(campo, v)} errores={errDentro(campo)} />
            ))}
          </Seccion>

          <Seccion titulo="Supervisión y pago">
            {(['supervisor', 'formaPago'] as const).map((campo) => (
              <Campo key={campo} etiqueta={etiqueta(campo)} error={err(campo)}>
                <textarea rows={3} value={form[campo]} maxLength={LIMITES.largo} onChange={(e) => cambiar({ [campo]: e.target.value })} />
              </Campo>
            ))}
          </Seccion>

          <Seccion titulo="Cronograma" ayuda='La fecha de cierre que se muestra sale de la fila cuya actividad diga "cierre" o "recepción".'>
            <TablaCronograma filas={form.cronograma} onChange={(cronograma) => cambiar({ cronograma })} errores={errDentro('cronograma')} />
          </Seccion>

          <Seccion titulo="Cómo postularse">
            <Campo etiqueta="Correos donde se reciben las postulaciones" error={errDentro('postulacion.emails').map(([, v]) => v).join(' ')} ayuda="Uno por línea.">
              <textarea rows={2} value={form.emails} onChange={(e) => cambiar({ emails: e.target.value })} />
            </Campo>
            <Campo etiqueta="Asunto exacto del correo" error={err('postulacion.asunto')}>
              <input value={form.asunto} maxLength={500} onChange={(e) => cambiar({ asunto: e.target.value })} />
            </Campo>
            <Campo etiqueta="Instrucciones y notas de envío" error={err('postulacion.instrucciones')} ayuda="Opcional. Se muestran en el botón de información.">
              <textarea rows={4} value={form.instrucciones} maxLength={5000} onChange={(e) => cambiar({ instrucciones: e.target.value })} />
            </Campo>
          </Seccion>

          <div className="editor-final">
            <button type="submit" className="btn btn-primario" disabled={guardando || (!sinGuardar && !!form.id)}>
              {guardando ? 'Guardando…' : 'Guardar y publicar'}
            </button>
          </div>
        </form>

        <VistaPrevia tipo={tipo} datos={cuerpo.data} />
      </div>
    </div>
  );
}

function nombreError(clave: string, etiqueta: (c: string) => string): string {
  const partes = clave.split('.');
  const base = partes[0] === 'postulacion' ? partes.slice(0, 2).join('.') : partes[0];
  const fila = partes.find((p) => /^\d+$/.test(p));
  return fila !== undefined ? `${etiqueta(base)} (fila ${Number(fila) + 1})` : etiqueta(base);
}

function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: ReactNode }) {
  return (
    <fieldset className="seccion">
      <legend>{titulo}</legend>
      {ayuda && <p className="ayuda">{ayuda}</p>}
      {children}
    </fieldset>
  );
}

function Campo({ etiqueta, error, ayuda, requerido, children }: { etiqueta: string; error?: string; ayuda?: string; requerido?: boolean; children: ReactNode }) {
  return (
    <label className={`campo ${error ? 'con-error' : ''}`}>
      <span className="campo-etiqueta">
        {etiqueta}
        {requerido && <span className="requerido"> *</span>}
      </span>
      {children}
      {ayuda && <span className="ayuda">{ayuda}</span>}
      {error && <span className="error">{error}</span>}
    </label>
  );
}

function CampoLista({ etiqueta, valor, onChange, errores }: { etiqueta: string; valor: string; onChange: (v: string) => void; errores: [string, string][] }) {
  const n = valor.split('\n').filter((l) => l.trim()).length;
  return (
    <Campo etiqueta={`${etiqueta} · ${n} ${n === 1 ? 'elemento' : 'elementos'}`} error={errores.map(([k, v]) => `${filaDe(k)}${v}`).join(' ')}>
      <textarea rows={Math.min(12, Math.max(3, n + 1))} value={valor} onChange={(e) => onChange(e.target.value)} />
    </Campo>
  );
}

const filaDe = (clave: string) => {
  const n = clave.split('.').find((p) => /^\d+$/.test(p));
  return n === undefined ? '' : `Fila ${Number(n) + 1}: `;
};

function mover<T>(lista: T[], i: number, j: number): T[] {
  if (j < 0 || j >= lista.length) return lista;
  const copia = [...lista];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}

function TablaItems({ items, onChange, errores }: { items: Item[]; onChange: (items: Item[]) => void; errores: [string, string][] }) {
  const set = (i: number, cambios: Partial<Item>) => onChange(items.map((it, k) => (k === i ? { ...it, ...cambios } : it)));

  // Pegar desde Excel en cualquier celda: si lo pegado tiene tabuladores o varias líneas, se convierte en filas.
  function alPegar(e: ClipboardEvent<HTMLInputElement>, i: number) {
    const texto = e.clipboardData.getData('text/plain');
    if (!texto.includes('\t') && !texto.trim().includes('\n')) return;
    e.preventDefault();
    const nuevas = itemsDesdeTexto(texto, i);
    if (nuevas.length === 0) return;
    onChange([...items.slice(0, i), ...nuevas, ...items.slice(i + 1)].slice(0, LIMITES.filasItems));
  }

  return (
    <div>
      {errores.length > 0 && <p className="error">{errores.map(([k, v]) => `${filaDe(k)}${v}`).join(' ')}</p>}
      <div className="tabla-envoltura">
        <table className="tabla-edicion">
          <thead>
            <tr><th className="col-num">#</th><th>Descripción</th><th className="col-media">Unidad</th><th className="col-media">Cantidad</th><th className="col-acciones" aria-label="Acciones"></th></tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}>
                <td><input aria-label={`Número fila ${i + 1}`} value={it.item} maxLength={20} onChange={(e) => set(i, { item: e.target.value })} onPaste={(e) => alPegar(e, i)} /></td>
                <td><input aria-label={`Descripción fila ${i + 1}`} value={it.nombre} onChange={(e) => set(i, { nombre: e.target.value })} onPaste={(e) => alPegar(e, i)} /></td>
                <td><input aria-label={`Unidad fila ${i + 1}`} value={it.unidad} maxLength={100} onChange={(e) => set(i, { unidad: e.target.value })} onPaste={(e) => alPegar(e, i)} /></td>
                <td><input aria-label={`Cantidad fila ${i + 1}`} value={it.cantidad} maxLength={100} onChange={(e) => set(i, { cantidad: e.target.value })} onPaste={(e) => alPegar(e, i)} /></td>
                <td className="col-acciones">
                  <button type="button" title="Subir" aria-label="Subir fila" onClick={() => onChange(mover(items, i, i - 1))}><IconoSubir /></button>
                  <button type="button" title="Bajar" aria-label="Bajar fila" onClick={() => onChange(mover(items, i, i + 1))}><IconoBajar /></button>
                  <button type="button" title="Quitar fila" aria-label="Quitar fila" className="quitar" onClick={() => onChange(items.filter((_, k) => k !== i))}><IconoCerrar tam={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tabla-pie">
        <button type="button" className="btn btn-chico" onClick={() => onChange([...items, { item: String(items.length + 1), nombre: '', unidad: '', cantidad: '' }])}><IconoMas /> Agregar fila</button>
        {items.length > 0 && (
          <button type="button" className="btn btn-chico btn-peligro" onClick={() => window.confirm('¿Vaciar toda la tabla?') && onChange([])}>Vaciar tabla</button>
        )}
        <span className="tenue">{items.length} {items.length === 1 ? 'fila' : 'filas'}</span>
      </div>
    </div>
  );
}

function TablaCronograma({ filas, onChange, errores }: { filas: FilaCronograma[]; onChange: (f: FilaCronograma[]) => void; errores: [string, string][] }) {
  const set = (i: number, cambios: Partial<FilaCronograma>) => onChange(filas.map((f, k) => (k === i ? { ...f, ...cambios } : f)));
  return (
    <div>
      {errores.length > 0 && <p className="error">{errores.map(([k, v]) => `${filaDe(k)}${v}`).join(' ')}</p>}
      <div className="tabla-envoltura">
        <table className="tabla-edicion">
          <thead>
            <tr><th>Actividad</th><th className="col-media">Fecha</th><th className="col-media">Hora</th><th>Lugar</th><th className="col-acciones" aria-label="Acciones"></th></tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i}>
                <td><input aria-label={`Actividad fila ${i + 1}`} value={f.actividad} maxLength={500} onChange={(e) => set(i, { actividad: e.target.value })} /></td>
                <td><input aria-label={`Fecha fila ${i + 1}`} value={f.fecha} maxLength={100} placeholder="28 diciembre 2026" onChange={(e) => set(i, { fecha: e.target.value })} /></td>
                <td><input aria-label={`Hora fila ${i + 1}`} value={f.hora} maxLength={100} placeholder="10:00 am" onChange={(e) => set(i, { hora: e.target.value })} /></td>
                <td><input aria-label={`Lugar fila ${i + 1}`} value={f.lugar} maxLength={1000} onChange={(e) => set(i, { lugar: e.target.value })} /></td>
                <td className="col-acciones">
                  <button type="button" title="Subir" aria-label="Subir fila" onClick={() => onChange(mover(filas, i, i - 1))}><IconoSubir /></button>
                  <button type="button" title="Bajar" aria-label="Bajar fila" onClick={() => onChange(mover(filas, i, i + 1))}><IconoBajar /></button>
                  <button type="button" title="Quitar fila" aria-label="Quitar fila" className="quitar" onClick={() => onChange(filas.filter((_, k) => k !== i))}><IconoCerrar tam={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tabla-pie">
        <button type="button" className="btn btn-chico" onClick={() => onChange([...filas, { actividad: '', fecha: '', hora: '', lugar: '' }])}><IconoMas /> Agregar fila</button>
      </div>
    </div>
  );
}

/** La página real (plantilla) en un iframe, actualizada mientras se escribe. */
function VistaPrevia({ tipo, datos }: { tipo: Tipo; datos: DatosConvocatoria }) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const [lista, setLista] = useState(false);
  const [movil, setMovil] = useState(false);
  const [tam, setTam] = useState({ ancho: 600, alto: 700 });

  useEffect(() => {
    const el = marco.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setTam({ ancho: e.contentRect.width, alto: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!lista) return;
    const t = setTimeout(() => {
      const doc = iframe.current?.contentDocument;
      if (doc) pintarVistaPrevia(doc, tipo, datos);
    }, 120);
    return () => clearTimeout(t);
  }, [lista, tipo, datos]);

  const anchoPagina = movil ? 390 : 1280;
  const escala = Math.min(1, tam.ancho / anchoPagina);

  return (
    <aside className="previa" aria-label="Vista previa">
      <div className="previa-barra">
        <strong>Vista previa</strong>
        <div className="pestanas pestanas-chicas">
          <button type="button" className={!movil ? 'activa' : ''} onClick={() => setMovil(false)}>Computador</button>
          <button type="button" className={movil ? 'activa' : ''} onClick={() => setMovil(true)}>Celular</button>
        </div>
      </div>
      <div className="previa-marco" ref={marco}>
        <iframe
          ref={iframe}
          src={`/admin/plantilla/${tipo}/`}
          title="Vista previa de la página"
          onLoad={() => setLista(true)}
          style={{
            width: anchoPagina,
            height: tam.alto / escala,
            transform: `scale(${escala})`,
            left: movil ? Math.max(0, (tam.ancho - anchoPagina) / 2) : 0,
          }}
        />
      </div>
      <p className="tenue previa-nota">Así se verá en el sitio. Los cambios se publican al guardar.</p>
    </aside>
  );
}
