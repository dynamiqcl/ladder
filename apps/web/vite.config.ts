import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // La web usa el código fuente de @ladder/shared: mismas validaciones que la API.
    alias: { '@ladder/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) },
  },
  server: {
    port: 5173,
    // En local, /api va a la API (Nest). En AWS, CloudFront enruta /api/* al balanceador.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
