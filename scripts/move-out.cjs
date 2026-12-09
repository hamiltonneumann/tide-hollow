// Usage: node scripts/move-out.cjs <target.ts> name1 name2 ... [--stmt "exact statement text"]... [--via name=expr]... [--dry]
// Moves whole top-level declarations (functions and const statements whose every name is listed) out of
// client/src/main.ts into a new module, exported, in their original order; main.ts then imports them.
// Refuses if a statement would be split or a moved declaration uses a main.ts name that isn't moved.
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '..'); const file = path.join(root, 'client/src/main.ts');
const args = process.argv.slice(2); const target = args.shift(); const names = []; const stmts = []; const via = {}; let dry = false;
for (let i = 0; i < args.length; i++) { if (args[i] === '--stmt') stmts.push(args[++i]); else if (args[i] === '--via') { const [k, v] = args[++i].split('='); via[k] = v; } else if (args[i] === '--dry') dry = true; else names.push(args[i]); }
let text = fs.readFileSync(file, 'utf8');
const program = ts.createProgram([file], { allowJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler });
const sf = program.getSourceFile(file); const checker = program.getTypeChecker();
const block = sf; // main.ts code is no longer wrapped in a block
const top = new Map();
for (const st of block.statements) {
  if (ts.isFunctionDeclaration(st) && st.name) top.set(st.name.text, st);
  if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
    if (ts.isIdentifier(d.name)) top.set(d.name.text, st);
    else (function names(b) { for (const e of b.elements || []) { if (e.name && ts.isIdentifier(e.name)) top.set(e.name.text, st); else if (e.name) names(e.name); } })(d.name); // destructuring
  }
}
const pick = new Set();
for (const n of names) { const st = top.get(n); if (!st) throw new Error('not a top-level name: ' + n); pick.add(st); }
for (const st of pick) if (ts.isVariableStatement(st)) {
  if (!(st.declarationList.flags & ts.NodeFlags.Const)) throw new Error('only const can move: ' + st.getText().slice(0, 60));
  for (const d of st.declarationList.declarations) if (!ts.isIdentifier(d.name) || !names.includes(d.name.text)) throw new Error('statement also declares ' + d.name.getText());
}
for (const s of stmts) { const st = block.statements.find(x => x.getText() === s); if (!st) throw new Error('statement not found: ' + s); pick.add(st); }
// dependency check: moved code may only use moved names, imports, game state, or names given with --via
// (each --via name=expr rewrites that name, inside the moved code, to expr)
const topStmts = new Set(top.values());
const stmtOf = n => { while (n && n.parent !== block) n = n.parent; return n; };
const rewrites = []; const problems = new Set();
for (const st of pick) (function w(x) {
  if (ts.isIdentifier(x)) {
    const sym = checker.getSymbolAtLocation(x);
    const decl = sym && sym.declarations && sym.declarations[0];
    if (decl && decl.getSourceFile() === sf) {
      const owner = stmtOf(decl);
      if (owner && topStmts.has(owner) && !pick.has(owner) && (ts.isFunctionDeclaration(decl) || ts.isVariableDeclaration(decl) || ts.isBindingElement(decl))) {
        if (via[x.text]) {
          const sh = ts.isShorthandPropertyAssignment(x.parent);
          rewrites.push({ s: x.getStart(), e: x.getEnd(), t: (sh ? x.text + ':' : '') + via[x.text] });
        } else problems.add(x.text);
      }
    }
  }
  ts.forEachChild(x, w);
})(st);
if (problems.size) { console.log('still in main.ts: ' + [...problems].join(' ')); process.exit(1); }
if (dry) { console.log('ok'); process.exit(0); }
const ordered = block.statements.filter(s => pick.has(s));
const body = ordered.map(st => {
  let t = st.getText(); const base = st.getStart();
  for (const r of rewrites.filter(r => r.s >= base && r.e <= st.getEnd()).sort((a, b) => b.s - a.s)) t = t.slice(0, r.s - base) + r.t + t.slice(r.e - base);
  return ts.isExpressionStatement(st) ? t : 'export ' + t;
}).join('\n');
// remove from main, back to front, taking the statement's leading comment only if it sits on its own lines
for (const st of [...ordered].reverse()) text = text.slice(0, st.getStart()) + text.slice(st.getEnd());
fs.writeFileSync(file, text);
const tpath = path.join(root, 'client/src', target);
fs.mkdirSync(path.dirname(tpath), { recursive: true });
const existing = fs.existsSync(tpath) ? fs.readFileSync(tpath, 'utf8') + '\n' : '';
fs.writeFileSync(tpath, existing + body + '\n');
console.log('moved', ordered.length, 'statements into', target);
