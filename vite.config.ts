import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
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
          const rootDir = import.meta.dirname;
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'emit-version-json',
        configureServer(server): void {
          server.middlewares.use('/version.json', (_req, res) => {
            try {
              const versionFile = fs.readFileSync(
                path.resolve(import.meta.dirname, 'src/game/version.ts'),
                'utf8'
              );
              const match = versionFile.match(/GAME_VERSION\s*=\s*['"]([^'"]+)['"]/);
              const version = match ? match[1] : 'unknown';
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('Cache-Control', 'no-store');
              res.end(JSON.stringify({version, buildTime: Date.now()}));
            } catch {
              res.statusCode = 500;
              res.end(JSON.stringify({version: 'unknown'}));
            }
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname;
          const distDir = path.resolve(rootDir, 'dist');
          if (!fs.existsSync(distDir)) {
            return;
          }
          try {
            const versionFile = fs.readFileSync(
              path.resolve(rootDir, 'src/game/version.ts'),
              'utf8'
            );
            const match = versionFile.match(/GAME_VERSION\s*=\s*['"]([^'"]+)['"]/);
            const version = match ? match[1] : 'unknown';
            fs.writeFileSync(
              path.resolve(distDir, 'version.json'),
              JSON.stringify({version, buildTime: Date.now()})
            );
          } catch {
            // ignore version write errors
          }
        },
      },
    ],
    // Pre-bundle core libraries + Three/addons/Motion/Firebase at dev boot so
    // cold loads do not stall on unbundled ESM waterfall crawls with HMR disabled.
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'three',
        'three/addons/geometries/ConvexGeometry.js',
        'three/addons/utils/BufferGeometryUtils.js',
        'motion/react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
      ],
    },
    build: {
      chunkSizeWarningLimit: 900,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {name: 'three-vendor', test: /node_modules[\\/]three/, priority: 30},
              {
                name: 'firebase-firestore',
                test: /node_modules[\\/](@firebase[\\/]firestore|firebase[\\/]firestore|re2js|@firebase[\\/]webchannel-wrapper)/,
                priority: 25,
              },
              {
                name: 'firebase-auth',
                test: /node_modules[\\/](@firebase|firebase)/,
                priority: 20,
              },
              {name: 'motion-vendor', test: /node_modules[\\/](motion|framer-motion)/, priority: 20},
              {name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler)/, priority: 20},
              {name: 'lucide-vendor', test: /node_modules[\\/]lucide-react/, priority: 20},
            ],
          },
        },
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
