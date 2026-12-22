// Lists load-time (outside any function) uses of names imported from a module on the same import cycle. Those can run before the other module has set the name up ("Cannot access X before initialization").
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const src = path.resolve(__dirname, '../client/src'); const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.ts$/.test(f.name)) files.push(p); } })(src);
const parsed = new Map(files.map(f => [f, ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, true)]));
const res = (from, spec) => { if (!spec.startsWith('.')) return null; const p = path.resolve(path.dirname(from), spec); return fs.existsSync(p + '.ts') ? p + '.ts' : null; };
const deps = new Map(); for (const [f, sf] of parsed) deps.set(f, sf.statements.filter(ts.isImportDeclaration).map(i => res(f, i.moduleSpecifier.text)).filter(Boolean));
// modules on an import cycle with each other (strongly connected components of the import graph)
const reach = (a, b, seen = new Set()) => { if (a === b) return true; if (seen.has(a)) return false; seen.add(a); return (deps.get(a) || []).some(d => reach(d, b, seen)); };
const main = path.join(src, 'main.ts');
const sameCycle = (a, b) => a !== b && reach(a, b) && reach(b, a);
// function declarations are set up before any module runs, so naming one is safe; calling one at load is not (it may reach values its module hasn't set yet)
const fnDecl = new Map(); for (const [f, sf] of parsed) fnDecl.set(f, new Set(sf.statements.filter(ts.isFunctionDeclaration).map(d => d.name && d.name.text)));
const cyc = new Set(files.filter(f => files.some(g => sameCycle(f, g))));
const fnLike = n => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n);
const iife = n => { let c = n, q = n.parent; while (q && ts.isParenthesizedExpression(q)) { c = q; q = q.parent; } return !!q && (ts.isCallExpression(q) || ts.isNewExpression(q)) && q.expression === c; };
let count = 0;
for (const f of cyc) { if (f === main) continue; /* main runs last */ const sf = parsed.get(f); const imp = new Map();
  for (const i of sf.statements.filter(ts.isImportDeclaration)) { const m = res(f, i.moduleSpecifier.text); if (!m || !sameCycle(f, m)) continue; const nb = i.importClause && i.importClause.namedBindings; if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) imp.set(e.name.text, { m, fn: fnDecl.get(m).has((e.propertyName || e.name).text) }); }
  for (const st of sf.statements) { if (ts.isImportDeclaration(st) || ts.isFunctionDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) continue; // types are gone by the time it runs
    (function walk(n) { if (fnLike(n) && !iife(n)) return; if (ts.isIdentifier(n) && imp.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) { const { m, fn } = imp.get(n.text); const called = (ts.isCallExpression(n.parent) || ts.isNewExpression(n.parent)) && n.parent.expression === n; if (!fn || called) { count++; console.log(path.relative(src, f) + ':' + (sf.getLineAndCharacterOfPosition(n.getStart()).line + 1), n.text, fn ? '(called)' : '', '<-', path.relative(src, m)); } } ts.forEachChild(n, walk); })(st); }
}
console.log(count, 'load-time uses across the cycle;', cyc.size, 'modules on it'); if (count) process.exit(1);
