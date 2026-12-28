import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function stampServiceWorkerBuildId(): Plugin {
  return {
    name: 'waitwhat-sw-build-id',
    closeBundle() {
      const swPath = path.resolve(process.cwd(), 'dist/client/sw.js');
      if (!fs.existsSync(swPath)) return;
      const buildId = Date.now().toString(36);
      const raw = fs.readFileSync(swPath, 'utf8');
      const stamped = raw.replace(/__WW_BUILD_ID__/g, buildId);
      fs.writeFileSync(swPath, stamped, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), stampServiceWorkerBuildId()],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
            {
              name: 'radix-vendor',
              test: /[\\/]node_modules[\\/]@radix-ui[\\/]/,
            },
            {
              name: 'icons-vendor',
              test: /[\\/]node_modules[\\/]@phosphor-icons[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
});
