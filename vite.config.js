import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(process.env.ZR_BUILD || 'debug') },
  build: { assetsDir: 'bundle', target: 'es2020' },
});
