// Lists load-time (outside any function) uses of names imported from modules that are part of the import cycle
// through main.ts. Those can run before the other module has set the name up ("Cannot access X before initialization").
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const src = path.resolve(__dirname, '../client/src'); const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.ts$/.test(f.name)) files.push(p); } })(src);
const parsed = new Map(files.map(f => [f, ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, true)]));
const res = (from, spec) => { if (!spec.startsWith('.')) return null; const p = path.resolve(path.dirname(from), spec); return fs.existsSync(p + '.ts') ? p + '.ts' : null; };
const deps = new Map(); for (const [f, sf] of parsed) deps.set(f, sf.statements.filter(ts.isImportDeclaration).map(i => res(f, i.moduleSpecifier.text)).filter(Boolean));
// modules on a cycle with main.ts: main reaches them and they reach main
const reach = (a, b, seen = new Set()) => { if (a === b) return true; if (seen.has(a)) return false; seen.add(a); return (deps.get(a) || []).some(d => reach(d, b, seen)); };
const main = path.join(src, 'main.ts');
// function declarations are set up before any module runs, so using one by name is safe (calling it may not be)
const fnDecl = new Map(); for (const [f, sf] of parsed) fnDecl.set(f, new Set(sf.statements.filter(ts.isFunctionDeclaration).map(d => d.name && d.name.text))); const cyc = new Set(files.filter(f => f === main || (reach(main, f) && reach(f, main))));
const fnLike = n => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n);
const iife = n => { let c = n, q = n.parent; while (q && ts.isParenthesizedExpression(q)) { c = q; q = q.parent; } return !!q && (ts.isCallExpression(q) || ts.isNewExpression(q)) && q.expression === c; };
let count = 0;
for (const f of cyc) { if (f === main) continue; /* main runs last */ const sf = parsed.get(f); const imp = new Map();
  for (const i of sf.statements.filter(ts.isImportDeclaration)) { const m = res(f, i.moduleSpecifier.text); if (!m || !cyc.has(m)) continue; const nb = i.importClause && i.importClause.namedBindings; if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) if (!fnDecl.get(m).has((e.propertyName || e.name).text)) imp.set(e.name.text, m); }
  for (const st of sf.statements) { if (ts.isImportDeclaration(st) || ts.isFunctionDeclaration(st)) continue;
    (function walk(n) { if (fnLike(n) && !iife(n)) return; if (ts.isIdentifier(n) && imp.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) { count++; console.log(path.relative(src, f) + ':' + (sf.getLineAndCharacterOfPosition(n.getStart()).line + 1), n.text, '<-', path.relative(src, imp.get(n.text))); } ts.forEachChild(n, walk); })(st); }
}
console.log(count, 'load-time uses across the cycle;', cyc.size, 'modules on it'); if (count) process.exit(1);
