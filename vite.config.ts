import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// `base: './'` deja que el build funcione abierto desde cualquier carpeta (o desde GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'node',
  },
});
