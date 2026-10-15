#!/usr/bin/env node
/*
 * Revisión de integración continua de VIRTUS.
 * El proyecto no tiene paso de build (HTML con CSS y JS en línea), así que "compilar" aquí significa:
 *   1. Analizar con Node cada <script> en línea de cada página para detectar errores de sintaxis
 *      (llaves sin cerrar, variables declaradas dos veces, etc.) sin ejecutar el código.
 *   2. Buscar marcas de conflicto de merge (<<<<<<<, =======, >>>>>>>) olvidadas.
 *   3. Verificar que los archivos locales enlazados (href/src) existan.
 * Sale con código 1 si encuentra algún error, lo que marca el pipeline en rojo.
 */
import { readFileSync, writeFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const SKIP_DIRS = new Set(['.git', 'node_modules', '.next', 'graphify-out', 'uploads', 'screenshots']);
const isCI = !!process.env.GITHUB_ACTIONS;
const errors = [];

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : htmlFiles(join(dir, e.name));
    return e.name.endsWith('.html') ? [join(dir, e.name)] : [];
  });
}
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

function report(file, line, message) {
  const rel = relative(ROOT, file);
  errors.push(`${rel}:${line}  ${message}`);
  // Anotación que GitHub muestra directamente sobre el archivo en el Pull Request
  if (isCI) console.log(`::error file=${rel},line=${line}::${message.replace(/\n/g, ' ')}`);
}

const tmp = mkdtempSync(join(tmpdir(), 'virtus-ci-'));
const files = htmlFiles(ROOT).sort();
let scripts = 0, links = 0;

for (const file of files) {
  const html = readFileSync(file, 'utf8');

  // 1. Sintaxis de JavaScript
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  for (let m; (m = scriptRe.exec(html)); ) {
    const [, attrs, code] = m;
    if (/\bsrc=/.test(attrs) || /type=["'](?!module|text\/javascript)/i.test(attrs) || !code.trim()) continue;
    scripts++;
    const startLine = lineAt(html, m.index + m[0].indexOf('>') + 1);
    const tmpFile = join(tmp, `s${scripts}.${/type=["']module/.test(attrs) ? 'mjs' : 'js'}`);
    writeFileSync(tmpFile, code);
    const res = spawnSync(process.execPath, ['--check', tmpFile], { encoding: 'utf8' });
    if (res.status !== 0) {
      const out = res.stderr || '';
      const at = out.match(/:(\d+)\n/);
      const msg = (out.match(/^(\w*Error: .*)$/m) || [, 'Error de sintaxis'])[1];
      report(file, at ? startLine + Number(at[1]) - 1 : startLine, `JavaScript: ${msg}`);
    }
  }

  // 2. Marcas de conflicto de merge
  const conflictRe = /^(<{7}|={7}|>{7})(\s|$)/gm;
  for (let m; (m = conflictRe.exec(html)); ) report(file, lineAt(html, m.index), `Marca de conflicto de merge sin resolver: "${m[1]}"`);

  // 3. Enlaces y recursos locales
  const refRe = /\b(?:href|src)=["']([^"'#?]+)[^"']*["']/gi;
  for (let m; (m = refRe.exec(html)); ) {
    const ref = m[1].trim();
    if (!ref || /^(?:[a-z]+:|\/\/|\$\{)/i.test(ref) || ref.includes('${')) continue;
    links++;
    const target = join(dirname(file), decodeURIComponent(ref));
    if (!existsSync(target)) report(file, lineAt(html, m.index), `Enlace roto: "${ref}" no existe`);
  }
}
rmSync(tmp, { recursive: true, force: true });

console.log(`\nRevisados ${files.length} archivos HTML · ${scripts} bloques de JavaScript · ${links} enlaces locales`);
if (errors.length) {
  console.error(`\n✗ ${errors.length} error${errors.length > 1 ? 'es' : ''}:\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log('✓ Todo compila y los enlaces existen.');
