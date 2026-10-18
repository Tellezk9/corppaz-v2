// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  site: 'https://corppaz.org',
  integrations: [react()],
  build: {
    // CSS inline en el HTML para evitar peticiones que bloquean el render
    inlineStylesheets: 'always',
  },
});
