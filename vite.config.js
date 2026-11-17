import { defineConfig } from 'vite';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
        blogfilm: resolve(__dirname, 'blogfilm.html'),
        perfil: resolve(__dirname, 'perfil.html'),
        terminal: resolve(__dirname, 'terminal-legado.html')
      }
    }
  }
});
