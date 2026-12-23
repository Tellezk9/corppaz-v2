// Iconos SVG del panel. Se usan en vez de caracteres como ↗ ↑ ↓ ✕, que iPhone y otros
// sistemas dibujan como emoji.

import type { ReactNode } from 'react';

type Props = { tam?: number };

function Svg({ tam = 16, children }: Props & { children: ReactNode }) {
  return (
    <svg
      className="icono"
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Abre en otra pestaña. */
export const IconoExterno = (p: Props) => (
  <Svg {...p}><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4" /></Svg>
);

export const IconoVolver = (p: Props) => (
  <Svg {...p}><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></Svg>
);

export const IconoSubir = (p: Props) => (
  <Svg {...p}><path d="m6 15 6-6 6 6" /></Svg>
);

export const IconoBajar = (p: Props) => (
  <Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>
);

export const IconoCerrar = (p: Props) => (
  <Svg {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>
);

export const IconoMas = (p: Props) => (
  <Svg {...p}><path d="M12 5v14" /><path d="M5 12h14" /></Svg>
);

/** Estrella de "destacada"; rellena cuando está activa. */
export const IconoEstrella = ({ tam = 16, llena = false }: Props & { llena?: boolean }) => (
  <svg className="icono" width={tam} height={tam} viewBox="0 0 24 24" fill={llena ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
  </svg>
);
