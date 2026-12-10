// Prepara la carpeta que se publica en GitHub Pages (por defecto _site/).
// - Lee la versión de casa/version.js (el único sitio donde se cambia).
// - Pone ?v=<versión> en los <script> locales de casa/index.html.
// - Escribe en casa/sw.js la versión y la lista de archivos para usar sin conexión,
//   sacada de los archivos reales de casa/ (así un .js nuevo entra solo).
// Si algo no cuadra (falta un archivo, no encuentra la versión…), se para con error
// y no se publica nada, para no dejar la app rota.
// Uso: node tools/build-pages.mjs [carpeta de salida]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(root, process.argv[2] || '_site');
const casa = path.join(root, 'casa');
const fail = msg => { console.error('build-pages: ' + msg); process.exit(1); };

const m = fs.readFileSync(path.join(casa, 'version.js'), 'utf8').match(/CASA_VERSION\s*=\s*(\d+)\s*;/);
if (!m) fail('no encuentro «self.CASA_VERSION = <número>;» en casa/version.js');
const version = Number(m[1]);

// Carpetas que no van en la caché del arranque: se descargan solo cuando hacen falta
// (lector de tiques y conversor de fotos HEIC, con su propia caché).
const SKIP_DIRS = new Set(['ocr', 'vendor']);
const SKIP_FILES = new Set(['sw.js', 'firestore.rules']);
const SKIP_EXT = new Set(['.md', '.rules']);

function walk(dir, rel = '') {
  const list = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name.startsWith('.')) continue;
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!SKIP_DIRS.has(r)) list.push(...walk(path.join(dir, e.name), r)); }
    else if (!SKIP_FILES.has(r) && !SKIP_EXT.has(path.extname(e.name))) list.push(r);
  }
  return list;
}

const files = walk(casa);
const withV = f => f.endsWith('.js') ? `${f}?v=${version}` : f;
const shell = ['./', ...files.map(withV)];

// index.html: versión en cada <script> local y comprobación de que existen
let html = fs.readFileSync(path.join(casa, 'index.html'), 'utf8');
const scripts = [];
html = html.replace(/(<script\b[^>]*\bsrc=")([^"]+)(")/g, (all, a, src, b) => {
  if (/^(?:[a-z]+:)?\/\//i.test(src)) return all;
  const clean = src.replace(/\?.*$/, '');
  if (!fs.existsSync(path.join(casa, clean))) fail(`index.html carga ${clean}, que no existe en casa/`);
  if (!files.includes(clean)) fail(`index.html carga ${clean}, que no entraría en la lista sin conexión`);
  scripts.push(clean);
  return a + clean + '?v=' + version + b;
});
if (!scripts.includes('version.js')) fail('index.html no carga version.js');

// sw.js: bloque BUILD sustituido por la versión y la lista
let sw = fs.readFileSync(path.join(casa, 'sw.js'), 'utf8');
const block = /\/\*BUILD:START\*\/[\s\S]*?\/\*BUILD:END\*\//;
if (!block.test(sw)) fail('no encuentro el bloque /*BUILD:START*/ … /*BUILD:END*/ en casa/sw.js');
sw = sw.replace(block, () => `const VERSION = ${version};\nconst SHELL = ${JSON.stringify(shell)};`);

// Copia lo mismo que se publicaba antes (raíz que redirige a casa/ + casa/) y aplica los cambios
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of ['index.html', '.nojekyll']) fs.copyFileSync(path.join(root, f), path.join(out, f));
fs.cpSync(casa, path.join(out, 'casa'), { recursive: true });
fs.writeFileSync(path.join(out, 'casa', 'index.html'), html);
fs.writeFileSync(path.join(out, 'casa', 'sw.js'), sw);
console.log(`build-pages: versión ${version}, ${scripts.length} scripts, ${shell.length} archivos sin conexión → ${path.relative(root, out) || '.'}`);
