import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ORIGINAL_ASSETS_ROOT = path.resolve(__dirname, '../ILHA_DOS_SONHOS_ASSETS_VILA/ASSETS');

function externalAssetsPlugin() {
  const routes = [
    { prefix: '/assets/models/vinish/', dir: path.join(ORIGINAL_ASSETS_ROOT, 'VINISH_DEV') },
    { prefix: '/assets/models/shuriken/', dir: path.join(ORIGINAL_ASSETS_ROOT, 'SHURIKEN_STUDIO') }
  ];

  return {
    name: 'ilha-external-glb-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        for (const route of routes) {
          if (urlPath.startsWith(route.prefix)) {
            const rel = path.basename(decodeURIComponent(urlPath.slice(route.prefix.length)));
            const fullPath = path.join(route.dir, rel);
            if (rel.endsWith('.glb') && fs.existsSync(fullPath)) {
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
        if (!fs.existsSync(route.dir)) continue;
        const targetDir = path.join(distRoot, route.prefix.replace(/^\//, ''));
        fs.mkdirSync(targetDir, { recursive: true });
        for (const file of fs.readdirSync(route.dir)) {
          if (file.endsWith('.glb')) {
            fs.copyFileSync(path.join(route.dir, file), path.join(targetDir, file));
          }
        }
      }
    }
  };
}

export default defineConfig({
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
