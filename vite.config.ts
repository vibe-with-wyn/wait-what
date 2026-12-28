import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const BUILD_ID = Date.now().toString(36);

function stampPwaBuildArtifacts(buildId: string): Plugin {
  return {
    name: 'waitwhat-pwa-build-stamp',
    closeBundle() {
      const outDir = path.resolve(process.cwd(), 'dist/client');
      const swPath = path.join(outDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const raw = fs.readFileSync(swPath, 'utf8');
        const stamped = raw.replace(/__WW_BUILD_ID__/g, buildId);
        fs.writeFileSync(swPath, stamped, 'utf8');
      }

      const versionPath = path.join(outDir, 'version.json');
      fs.writeFileSync(
        versionPath,
        JSON.stringify({ buildId, builtAt: new Date().toISOString() }),
        'utf8'
      );
    },
  };
}

export default defineConfig({
  define: {
    __WW_APP_BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [react(), tailwindcss(), stampPwaBuildArtifacts(BUILD_ID)],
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
