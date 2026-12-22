// Imágenes de marca (las mismas del sitio). Las rutas las pone src/pages/admin/index.astro en data-*.
export const marca = { logo: '', isotipo: '' };

export function leerMarca(el: HTMLElement) {
  marca.logo = el.dataset.logo ?? '';
  marca.isotipo = el.dataset.isotipo ?? '';
}
