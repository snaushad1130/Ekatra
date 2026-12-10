import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the built site also works from a sub-path (e.g. GitHub Pages).
export default defineConfig({
  plugins: [react()],
  base: './',
});
