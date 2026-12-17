import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  // Relative base so the same build works at https://roboht.github.io/resident-answers/ and locally.
  base: './',
  plugins: [react()],
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
  server: { port: 5181, strictPort: true },
  preview: { port: 4181, strictPort: true },
});
