import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';
import { buildSecurityHeaders } from './src/lib/security/headers';

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(frontendRoot, '..');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, frontendRoot, '');
  const supabaseUrl = env.VITE_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '';
  const previewHeaders = buildSecurityHeaders({ supabaseUrl });
  // React Fast Refresh injects an inline module in dev; production stays strict.
  const devHeaders = buildSecurityHeaders({ supabaseUrl, allowInlineScripts: true });

  return {
    base: process.env.VITE_BASE_PATH ?? '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(frontendRoot, 'src'),
        '@assets': path.resolve(frontendRoot, 'public'),
      },
      dedupe: ['react', 'react-dom'],
    },
    root: frontendRoot,
    build: {
      outDir: path.resolve(frontendRoot, 'dist'),
      emptyOutDir: true,
      sourcemap: false,
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      fs: { allow: [projectRoot] },
      headers: devHeaders,
    },
    preview: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      headers: previewHeaders,
    },
  };
});
