import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the built site also works from a sub-path (e.g. GitHub Pages).
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxy = {};
  if (command === 'serve') {
    if (!env.API_PROXY_TARGET) {
      throw new Error('API_PROXY_TARGET is missing. Copy .env.example to .env and set it.');
    }
    proxy['/api'] = {
      target: env.API_PROXY_TARGET,
      changeOrigin: true,
    };
  }
  return {
    plugins: [react()],
    base: './',
    server: {
      proxy,
      // Quick tunnels send a *.trycloudflare.com Host header.
      allowedHosts: ['.trycloudflare.com'],
    },
  };
});
