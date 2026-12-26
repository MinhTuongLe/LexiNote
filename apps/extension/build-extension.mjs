import { build } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runBuild() {
  // 1. Build popup HTML + React bundle (cleans dist/ and copies public/)
  await build({
    configFile: false,
    root: __dirname,
    plugins: [react()],
    base: './',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          popup: path.resolve(__dirname, 'popup.html'),
        },
      },
    },
  });

  // 2. Build standalone MV3 scripts (service worker + content scripts) as self-contained bundles
  const standaloneEntries = [
    {
      name: 'LexiNoteBackground',
      entry: path.resolve(__dirname, 'src/background/service-worker.ts'),
      fileName: 'background.js',
      format: 'es',
    },
    {
      name: 'LexiNoteWebBridge',
      entry: path.resolve(__dirname, 'src/content/web-bridge.ts'),
      fileName: 'web-bridge.js',
      format: 'iife',
    },
    {
      name: 'LexiNoteSelectionWidget',
      entry: path.resolve(__dirname, 'src/content/selection-widget.ts'),
      fileName: 'selection-widget.js',
      format: 'iife',
    },
  ];

  for (const script of standaloneEntries) {
    await build({
      configFile: false,
      root: __dirname,
      publicDir: false,
      build: {
        outDir: 'dist',
        emptyOutDir: false,
        lib: {
          entry: script.entry,
          name: script.name,
          formats: [script.format],
          fileName: () => script.fileName,
        },
        rollupOptions: {
          output: {
            inlineDynamicImports: true,
          },
        },
      },
    });
  }

  console.log('LexiNote Chrome Extension built successfully into apps/extension/dist');
}

runBuild().catch((err) => {
  console.error('Failed to build LexiNote Chrome Extension:', err);
  process.exit(1);
});
