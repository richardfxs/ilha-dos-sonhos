import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ORIGINAL_ASSETS_ROOT = path.resolve(__dirname, '../ILHA_DOS_SONHOS_ASSETS_VILA/ASSETS');
const PUBLIC_MODELS_ROOT = path.resolve(__dirname, 'public/assets/models');

function externalAssetsPlugin() {
  const routes = [
    { prefix: '/assets/models/vinish/', localDir: path.join(PUBLIC_MODELS_ROOT, 'vinish'), extDir: path.join(ORIGINAL_ASSETS_ROOT, 'VINISH_DEV') },
    { prefix: '/assets/models/shuriken/', localDir: path.join(PUBLIC_MODELS_ROOT, 'shuriken'), extDir: path.join(ORIGINAL_ASSETS_ROOT, 'SHURIKEN_STUDIO') }
  ];

  return {
    name: 'ilha-external-glb-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        for (const route of routes) {
          if (urlPath.startsWith(route.prefix)) {
            const rel = path.basename(decodeURIComponent(urlPath.slice(route.prefix.length)));
            if (!rel.endsWith('.glb')) break;
            const localPath = path.join(route.localDir, rel);
            const fallbackPath = path.join(route.extDir, rel);
            const fullPath = fs.existsSync(localPath) ? localPath : fallbackPath;
            if (fs.existsSync(fullPath)) {
              res.setHeader('Content-Type', 'model/gltf-binary');
              res.setHeader('Cache-Control', 'public, max-age=3600');
              fs.createReadStream(fullPath).pipe(res);
              return;
            }
          }
        }
        next();
      });
    },
    closeBundle() {
      const distRoot = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distRoot)) return;
      for (const route of routes) {
        const targetDir = path.join(distRoot, route.prefix.replace(/^\//, ''));
        fs.mkdirSync(targetDir, { recursive: true });
        if (fs.existsSync(route.extDir)) {
          for (const file of fs.readdirSync(route.extDir)) {
            if (file.endsWith('.glb')) {
              const dst = path.join(targetDir, file);
              if (!fs.existsSync(dst)) {
                fs.copyFileSync(path.join(route.extDir, file), dst);
              }
            }
          }
        }
      }
    }
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || (process.env.GITHUB_ACTIONS ? '/ilha-dos-sonhos/' : '/'),
  plugins: [externalAssetsPlugin()],
  server: {
    watch: {
      ignored: ['**/*.zip']
    }
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200
  }
});
