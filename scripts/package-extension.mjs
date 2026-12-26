import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const extDistDir = path.join(repoRoot, 'apps/extension/dist');
const outDir = path.join(repoRoot, 'apps/frontend/public/downloads');
const outZip = path.join(outDir, 'lexinote-extension.zip');

if (!fs.existsSync(path.join(extDistDir, 'manifest.json'))) {
  console.error('Missing apps/extension/dist/manifest.json. Run extension build first.');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

// Use Python's built-in zipfile module for deterministic cross-platform zip creation
// (zero extra npm dependencies required).
const pyScript = `
import os, sys, zipfile
src_dir, out_zip = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out_zip, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk(src_dir):
        dirs.sort()
        files.sort()
        for fname in files:
            full = os.path.join(root, fname)
            rel = os.path.relpath(full, src_dir)
            zf.write(full, rel)
`;

execFileSync('python3', ['-c', pyScript, extDistDir, outZip], { stdio: 'inherit' });
const stats = fs.statSync(outZip);
console.log(`Packaged ${path.relative(repoRoot, outZip)} (${(stats.size / 1024).toFixed(1)} KB)`);
