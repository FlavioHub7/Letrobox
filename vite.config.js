import { defineConfig } from 'vite';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { cpSync, existsSync } from 'fs';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const frontendDir = resolve(__dirname, 'frontend');

export default defineConfig({
  root: frontendDir,
  envDir: __dirname,
  publicDir: resolve(frontendDir, 'public'),
  base: './',
  plugins: [
    {
      name: 'copy-static-assets-images',
      closeBundle() {
        const srcDir = resolve(frontendDir, 'assets/images');
        const destDir = resolve(__dirname, 'dist/assets/images');
        if (existsSync(srcDir)) {
          cpSync(srcDir, destDir, { recursive: true });
        }
      }
    }
  ],
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    target: 'esnext',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: {
        main: resolve(frontendDir, 'index.html'),
        dashboard: resolve(frontendDir, 'dashboard.html'),
        blogfilm: resolve(frontendDir, 'blogfilm.html'),
        perfil: resolve(frontendDir, 'perfil.html'),
        terminal: resolve(frontendDir, 'terminal-legado.html')
      }
    }
  }
});
