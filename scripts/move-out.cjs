// Usage: node scripts/move-out.cjs <target.ts> name1 name2 ... [--stmt "exact statement text"]...
// Moves whole top-level declarations (functions and const statements whose every name is listed) out of
// client/src/main.ts into a new module, exported, in their original order; main.ts then imports them.
// Refuses if a statement would be split or a moved declaration uses a main.ts name that isn't moved.
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '..'); const file = path.join(root, 'client/src/main.ts');
const args = process.argv.slice(2); const target = args.shift(); const names = []; const stmts = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--stmt') stmts.push(args[++i]); else names.push(args[i]); }
let text = fs.readFileSync(file, 'utf8');
const program = ts.createProgram([file], { allowJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler });
const sf = program.getSourceFile(file); const checker = program.getTypeChecker();
const block = sf.statements.find(s => ts.isBlock(s));
const top = new Map();
for (const st of block.statements) {
  if (ts.isFunctionDeclaration(st) && st.name) top.set(st.name.text, st);
  if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) top.set(d.name.text, st);
}
const pick = new Set();
for (const n of names) { const st = top.get(n); if (!st) throw new Error('not a top-level name: ' + n); pick.add(st); }
for (const st of pick) if (ts.isVariableStatement(st)) {
  if (!(st.declarationList.flags & ts.NodeFlags.Const)) throw new Error('only const can move: ' + st.getText().slice(0, 60));
  for (const d of st.declarationList.declarations) if (!names.includes(d.name.text)) throw new Error('statement also declares ' + d.name.text);
}
for (const s of stmts) { const st = block.statements.find(x => x.getText() === s); if (!st) throw new Error('statement not found: ' + s); pick.add(st); }
// dependency check: moved code may only use moved names, imports, or game state
const topStmts = new Set(top.values());
const stmtOf = n => { while (n && n.parent !== block) n = n.parent; return n; };
for (const st of pick) (function w(x) {
  if (ts.isIdentifier(x)) {
    const sym = checker.getSymbolAtLocation(x);
    const decl = sym && sym.declarations && sym.declarations[0];
    if (decl && decl.getSourceFile() === sf) {
      const owner = stmtOf(decl);
      if (owner && topStmts.has(owner) && !pick.has(owner) && (ts.isFunctionDeclaration(decl) || ts.isVariableDeclaration(decl)))
        throw new Error(x.text + ' is used by moved code but stays in main.ts (line ' + (sf.getLineAndCharacterOfPosition(x.getStart()).line + 1) + ')');
    }
  }
  ts.forEachChild(x, w);
})(st);
const ordered = block.statements.filter(s => pick.has(s));
const body = ordered.map(st => {
  const t = st.getText();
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
