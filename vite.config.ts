import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

const DEFAULT_BASE_URL = 'https://hunarim.uz';

function resolveViteAppBaseUrl(raw?: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return DEFAULT_BASE_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_BASE_URL;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return cleanPath && cleanPath !== '/' ? `${parsed.origin}${cleanPath}` : parsed.origin;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const appBaseUrl = resolveViteAppBaseUrl(env.VITE_APP_URL ?? process.env.VITE_APP_URL);

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'apply-vite-app-url-to-seo-assets',
        transformIndexHtml(html: string): string {
          if (appBaseUrl === DEFAULT_BASE_URL) {
            return html;
          }
          return html.split(DEFAULT_BASE_URL).join(appBaseUrl);
        },
        closeBundle(error?: Error): void {
          if (error || appBaseUrl === DEFAULT_BASE_URL) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          for (const fileName of ['robots.txt', 'sitemap.xml']) {
            const targetPath = path.join(distDir, fileName);
            if (fs.existsSync(targetPath)) {
              const original = fs.readFileSync(targetPath, 'utf8');
              fs.writeFileSync(targetPath, original.split(DEFAULT_BASE_URL).join(appBaseUrl), 'utf8');
            }
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
