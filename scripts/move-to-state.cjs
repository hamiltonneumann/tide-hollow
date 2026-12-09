// Usage: node scripts/move-to-state.cjs [--obj game --from ./core/state] name1 name2 ...  (then add the fields to client/src/core/state.ts and run npm run build)
// Moves chosen top-level `let` variables of main.ts onto a shared `game` object, using the TypeScript
// language service so only references to those exact bindings are rewritten (shadowed locals stay).
const ts = require('typescript');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const file = path.join(root, 'client/src/main.ts');
const argv = process.argv.slice(2); let OBJ = 'game', FROM = './core/state';
const NAMES = []; for (let i = 0; i < argv.length; i++) { if (argv[i] === '--obj') OBJ = argv[++i]; else if (argv[i] === '--from') FROM = argv[++i]; else NAMES.push(argv[i]); }
let text = fs.readFileSync(file, 'utf8').replace('// @ts-nocheck', '//  ts-nocheck');
const host = {
  getScriptFileNames: () => [file], getScriptVersion: () => '1', getScriptSnapshot: f => ts.ScriptSnapshot.fromString(f === file ? text : fs.readFileSync(f, 'utf8')),
  getCurrentDirectory: () => root, getCompilationSettings: () => ({ allowJs: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true }),
  getDefaultLibFileName: o => ts.getDefaultLibFilePath(o), fileExists: ts.sys.fileExists, readFile: ts.sys.readFile, readDirectory: ts.sys.readDirectory, directoryExists: ts.sys.directoryExists, getDirectories: ts.sys.getDirectories,
};
const ls = ts.createLanguageService(host);
const sf = ls.getProgram().getSourceFile(file);
// no other binding called `game` (references to the imported one are fine)
let clash = false; (function walk(n) { if ((ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isFunctionDeclaration(n)) && n.name && ts.isIdentifier(n.name) && n.name.text === OBJ) clash = true; ts.forEachChild(n, walk); })(sf);
if (clash) throw new Error('identifier game already used');
const block = sf; // main.ts code is no longer wrapped in a block
const edits = []; const inits = {}; const other = [];
for (const st of block.statements) {
  if (!ts.isVariableStatement(st) || !(st.declarationList.flags & ts.NodeFlags.Let)) continue;
  const decls = st.declarationList.declarations;
  const moved = decls.filter(d => ts.isIdentifier(d.name) && NAMES.includes(d.name.text));
  if (!moved.length) continue;
  for (const d of moved) {
    const locs = ls.findRenameLocations(file, d.name.getStart(), false, false, { providePrefixAndSuffixTextForRename: true });
    for (const l of locs) {
      if (l.fileName !== file) { other.push({ f: l.fileName, s: l.textSpan.start, e: l.textSpan.start + l.textSpan.length, name: d.name.text }); continue; } // another module imports it from main.ts
      if (l.textSpan.start === d.name.getStart()) continue; // the declaration itself, handled below
      const pre = l.prefixText || '', suf = l.suffixText || '';
      edits.push({ s: l.textSpan.start, e: l.textSpan.start + l.textSpan.length, t: pre + OBJ + '.' + d.name.text + suf });
    }
  }
  // rewrite the statement: kept declarators stay `let`, moved ones with an initializer become `game.x=init;`
  const keep = decls.filter(d => !moved.includes(d)).map(d => d.getText());
  const assigns = moved.filter(d => d.initializer).map(d => OBJ + '.' + d.name.text + '=' + d.initializer.getText() + ';');
  const fullEnd = st.getEnd();
  edits.push({ s: st.getStart(), e: fullEnd, t: (keep.length ? (st.modifiers && st.modifiers.some(m => m.kind === ts.SyntaxKind.ExportKeyword) ? 'export ' : '') + 'let ' + keep.join(',') + ';' : '') + assigns.join(''), stmt: true });
  for (const d of moved) inits[d.name.text] = true;
}
// apply edits back to front; reference edits inside a rewritten statement's initializers need care
edits.sort((a, b) => b.s - a.s);
for (let i = 1; i < edits.length; i++) if (edits[i].e > edits[i - 1].s) throw new Error('overlapping edits at ' + edits[i].s + ': ' + text.slice(edits[i].s, edits[i].e).slice(0, 80));
for (const ed of edits) text = text.slice(0, ed.s) + ed.t + text.slice(ed.e);
text = text.replace('//  ts-nocheck', '// @ts-nocheck');
if (!text.includes('import { ' + OBJ + ' } from ')) text = text.replace(/(import [^\n]*\n)(?![\s\S]*import [^\n]*\n)/, '$1import { ' + OBJ + " } from '" + FROM + "';\n");
fs.writeFileSync(file, text);
// other modules that imported a moved let from main.ts: drop it from the import and use OBJ.name instead
const byFile = {}; for (const o of other) (byFile[o.f] = byFile[o.f] || []).push(o);
for (const [f, list] of Object.entries(byFile)) {
  let t = fs.readFileSync(f, 'utf8'); const osf = ts.createSourceFile(f, t, ts.ScriptTarget.ES2022, true);
  const inImport = pos => { let n = (function find(x) { if (pos >= x.getStart(osf) && pos < x.getEnd()) { let r = x; ts.forEachChild(x, c => { const k = find(c); if (k) r = k; }); return r; } })(osf); for (; n; n = n.parent) if (ts.isImportDeclaration(n)) return n; return null; };
  const eds = []; const drop = new Set();
  for (const o of list) { const imp = inImport(o.s); if (imp) { drop.add(o.name); continue; } eds.push({ s: o.s, e: o.e, t: OBJ + '.' + o.name }); }
  eds.sort((a, b) => b.s - a.s); for (const ed of eds) t = t.slice(0, ed.s) + ed.t + t.slice(ed.e);
  t = t.replace(/import \{([^}]*)\} from '([^']*main)';/, (m, names, spec) => { const keep = names.split(',').map(x => x.trim()).filter(x => x && !drop.has(x)); return keep.length ? `import { ${keep.join(', ')} } from '${spec}';` : ''; });
  if (!new RegExp('import \\{[^}]*\\b' + OBJ + '\\b[^}]*\\} from').test(t)) { let r = path.relative(path.dirname(f), path.join(root, 'client/src', FROM)).replace(/\\/g, '/'); if (!r.startsWith('.')) r = './' + r; t = `import { ${OBJ} } from '${r}';\n` + t; t = t.replace(/^(import \{[^\n]*\n)(\/\/ @ts-nocheck\n)/, '$2$1'); }
  fs.writeFileSync(f, t); console.log('rewrote', eds.length, 'uses in', path.relative(root, f));
}
const missing = NAMES.filter(n => !inits[n]);
console.log('moved', Object.keys(inits).join(' '), missing.length ? 'NOT FOUND ' + missing.join(' ') : '', 'edits', edits.length);
