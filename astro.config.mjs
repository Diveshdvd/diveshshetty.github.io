import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://diveshshetty.in',
  output: 'static',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'auto' }
});
