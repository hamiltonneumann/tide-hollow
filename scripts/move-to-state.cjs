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
const edits = []; const inits = {};
for (const st of block.statements) {
  if (!ts.isVariableStatement(st) || !(st.declarationList.flags & ts.NodeFlags.Let)) continue;
  const decls = st.declarationList.declarations;
  const moved = decls.filter(d => ts.isIdentifier(d.name) && NAMES.includes(d.name.text));
  if (!moved.length) continue;
  for (const d of moved) {
    const locs = ls.findRenameLocations(file, d.name.getStart(), false, false, { providePrefixAndSuffixTextForRename: true });
    for (const l of locs) {
      if (l.textSpan.start === d.name.getStart()) continue; // the declaration itself, handled below
      const pre = l.prefixText || '', suf = l.suffixText || '';
      edits.push({ s: l.textSpan.start, e: l.textSpan.start + l.textSpan.length, t: pre + OBJ + '.' + d.name.text + suf });
    }
  }
  // rewrite the statement: kept declarators stay `let`, moved ones with an initializer become `game.x=init;`
  const keep = decls.filter(d => !moved.includes(d)).map(d => d.getText());
  const assigns = moved.filter(d => d.initializer).map(d => OBJ + '.' + d.name.text + '=' + d.initializer.getText() + ';');
  const fullEnd = st.getEnd();
  edits.push({ s: st.getStart(), e: fullEnd, t: (keep.length ? 'let ' + keep.join(',') + ';' : '') + assigns.join(''), stmt: true });
  for (const d of moved) inits[d.name.text] = true;
}
// apply edits back to front; reference edits inside a rewritten statement's initializers need care
edits.sort((a, b) => b.s - a.s);
for (let i = 1; i < edits.length; i++) if (edits[i].e > edits[i - 1].s) throw new Error('overlapping edits at ' + edits[i].s + ': ' + text.slice(edits[i].s, edits[i].e).slice(0, 80));
for (const ed of edits) text = text.slice(0, ed.s) + ed.t + text.slice(ed.e);
text = text.replace('//  ts-nocheck', '// @ts-nocheck');
if (!text.includes('import { ' + OBJ + ' } from ')) text = text.replace(/(import [^\n]*\n)(?![\s\S]*import [^\n]*\n)/, '$1import { ' + OBJ + " } from '" + FROM + "';\n");
fs.writeFileSync(file, text);
const missing = NAMES.filter(n => !inits[n]);
console.log('moved', Object.keys(inits).join(' '), missing.length ? 'NOT FOUND ' + missing.join(' ') : '', 'edits', edits.length);
