import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import path from 'path';
import {defineConfig} from 'vite';

import { handleLiveScanRequest } from './src/server/liveScanHandler.ts';

function telemetryApiPlugin() {
  return {
    name: 'telemetry-api-plugin',
    configureServer(server: any) {
      server.middlewares.use('/api/telemetry/live-scan', (req: any, res: any) => {
        void handleLiveScanRequest(req, res);
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), telemetryApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '/components': path.resolve(__dirname, 'src/components'),
        'components': path.resolve(__dirname, 'src/components'),
      },
    },
    optimizeDeps: {
      esbuildOptions: {
        minify: true,
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify - file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
