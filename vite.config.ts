import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

const PRECACHE_EXTENSIONS = new Set([
  '.js',
  '.css',
  '.svg',
  '.png',
  '.woff',
  '.woff2',
  '.ttf',
]);

function readVersionMeta(rootDir: string): { version: string; build: string } {
  try {
    const versionFile = fs.readFileSync(path.join(rootDir, 'src/data/version.ts'), 'utf8');
    const versionMatch = versionFile.match(/CURRENT_VERSION\s*=\s*['"]([^'"]+)['"]/);
    const buildMatch = versionFile.match(/CURRENT_BUILD\s*=\s*(\d+)/);
    return {
      version: versionMatch?.[1] || '0.0.0',
      build: buildMatch?.[1] || '0',
    };
  } catch {
    return { version: '0.0.0', build: '0' };
  }
}

function collectDistAssets(dir: string, baseDir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectDistAssets(fullPath, baseDir, out);
    } else if (PRECACHE_EXTENSIONS.has(path.extname(entry.name))) {
      const rel = path.relative(baseDir, fullPath).split(path.sep).join('/');
      out.push(`/${rel}`);
    }
  }
  return out;
}

function serviceWorkerStampPlugin(): Plugin {
  let rootDir = process.cwd();
  let outDir = 'dist';

  return {
    name: 'sw-version-and-precache-stamp',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root;
      outDir = config.build.outDir;
    },
    closeBundle() {
      const distPath = path.resolve(rootDir, outDir);
      const swPath = path.join(distPath, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const { version, build } = readVersionMeta(rootDir);
      const cacheName = `whiteboard-pwa-v${version}-b${build}`;

      const coreAssets = [
        '/',
        '/index.html',
        '/site.webmanifest',
        '/favicon.svg',
        '/pwa-192x192.svg',
        '/VazirComicSansV3.ttf',
      ];
      const builtAssets = collectDistAssets(path.join(distPath, 'assets'), distPath).sort();
      const precacheList = Array.from(new Set([...coreAssets, ...builtAssets]));

      let swSource = fs.readFileSync(swPath, 'utf8');
      swSource = swSource.replace(
        /const CACHE_NAME = ['"][^'"]+['"];/,
        `const CACHE_NAME = '${cacheName}';`
      );
      swSource = swSource.replace(
        /const PRECACHE_ASSETS = \[[\s\S]*?\];/,
        `const PRECACHE_ASSETS = ${JSON.stringify(precacheList, null, 2)};`
      );

      fs.writeFileSync(swPath, swSource, 'utf8');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), serviceWorkerStampPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâ€”file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
