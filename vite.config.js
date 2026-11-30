import { defineConfig } from 'vite';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { cpSync, existsSync } from 'fs';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'copy-static-assets-images',
      closeBundle() {
        const srcDir = resolve(__dirname, 'assets/images');
        const destDir = resolve(__dirname, 'dist/assets/images');
        if (existsSync(srcDir)) {
          cpSync(srcDir, destDir, { recursive: true });
        }
      }
    }
  ],
  build: {
    target: 'esnext',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
        blogfilm: resolve(__dirname, 'blogfilm.html'),
        perfil: resolve(__dirname, 'perfil.html'),
        terminal: resolve(__dirname, 'terminal-legado.html')
      },
      output: {
        manualChunks(id) {
          if (id.includes('@supabase/supabase-js')) {
            return 'supabase-vendor';
          }
        }
      }
    }
  }
});
