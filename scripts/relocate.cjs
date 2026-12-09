// Usage: node scripts/relocate.cjs <from.ts> <to.ts> name1 name2 ...   (paths relative to client/src)
// Moves top-level declarations from one module to another and fixes every import in client/src.
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const src = path.resolve(__dirname, '../client/src');
const [fromRel, toRel, ...names] = process.argv.slice(2); const from = path.join(src, fromRel), to = path.join(src, toRel);
const relTo = (a, b) => { let r = path.relative(path.dirname(a), b).replace(/\\/g, '/').replace(/\.ts$/, ''); return r.startsWith('.') ? r : './' + r; };
const res = (f, spec) => spec.startsWith('.') ? path.resolve(path.dirname(f), spec) + '.ts' : spec;
const parse = f => ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, true);
const declNames = st => { if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) return [st.name.text]; if (ts.isVariableStatement(st)) { const o = []; const b = n => { if (ts.isIdentifier(n)) o.push(n.text); else for (const e of n.elements) if (!ts.isOmittedExpression(e)) b(e.name); }; st.declarationList.declarations.forEach(d => b(d.name)); return o; } return []; };
const ids = n => { const s = new Set(); (function w(x) { if (ts.isIdentifier(x) && !(ts.isPropertyAccessExpression(x.parent) && x.parent.name === x) && !(ts.isPropertyAssignment(x.parent) && x.parent.name === x)) s.add(x.text); ts.forEachChild(x, w); })(n); return s; };
const fsf = parse(from); let ftext = fsf.getFullText();
const moved = fsf.statements.filter(st => declNames(st).some(n => names.includes(n)));
for (const st of moved) { const extra = declNames(st).filter(n => !names.includes(n)); if (extra.length) throw new Error('statement also declares ' + extra.join(',')); }
const used = new Set(); moved.forEach(st => ids(st).forEach(x => used.add(x)));
// what the moved code needs: from's imports, and from's own remaining declarations
const imps = []; for (const i of fsf.statements.filter(ts.isImportDeclaration)) { const c = i.importClause; if (!c) continue; const spec = i.moduleSpecifier.text; const abs = res(from, spec); const target = abs.endsWith('.ts') ? relTo(to, abs) : spec;
  if (c.namedBindings && ts.isNamespaceImport(c.namedBindings) && used.has(c.namedBindings.name.text)) imps.push(`import * as ${c.namedBindings.name.text} from '${target}';`);
  if (c.namedBindings && ts.isNamedImports(c.namedBindings)) { const n = c.namedBindings.elements.filter(e => used.has(e.name.text)).map(e => e.getText()); if (n.length && path.resolve(abs) !== path.resolve(to)) imps.push(`import { ${n.join(', ')} } from '${target}';`); } }
const stay = fsf.statements.filter(st => !moved.includes(st)).flatMap(declNames).filter(n => used.has(n));
if (stay.length) { imps.push(`import { ${stay.join(', ')} } from '${relTo(to, from)}';`); console.log('note: the moved code still uses', stay.join(' '), 'from', fromRel); }
const body = moved.map(st => { const t = ftext.slice(st.getFullStart(), st.getEnd()).replace(/^\s*\n/, ''); return /^(\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*export /.test(t) ? t : t.replace(st.getText(), 'export ' + st.getText()); }).join('\n');
for (const st of [...moved].reverse()) ftext = ftext.slice(0, st.getFullStart()) + ftext.slice(st.getEnd());
// the destination
let ttext = fs.existsSync(to) ? fs.readFileSync(to, 'utf8') : '// @ts-nocheck\n';
const tsf = ts.createSourceFile(to, ttext, ts.ScriptTarget.ES2022, true); const lastImp = tsf.statements.filter(ts.isImportDeclaration).pop();
const at = lastImp ? lastImp.getEnd() : (ttext.indexOf('\n', ttext.indexOf('@ts-nocheck')) + 1);
const newImps = imps.filter(l => !ttext.includes(l));
ttext = ttext.slice(0, at) + (newImps.length ? (lastImp ? '\n' : '') + newImps.join('\n') + (lastImp ? '' : '\n') : '') + ttext.slice(at);
ttext = ttext.trimEnd() + '\n\n' + body.trim() + '\n';
fs.writeFileSync(to, ttext);
// the source: still uses any moved name? import it back
const rest = ts.createSourceFile(from, ftext, ts.ScriptTarget.ES2022, true); const need = new Set(); rest.statements.filter(s => !ts.isImportDeclaration(s)).forEach(s => ids(s).forEach(x => names.includes(x) && need.add(x)));
fs.writeFileSync(from, ftext);
const files = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.ts$/.test(f.name)) files.push(p); } })(src);
for (const f of files) {
  if (f === to) continue; let t = fs.readFileSync(f, 'utf8'); const sf = ts.createSourceFile(f, t, ts.ScriptTarget.ES2022, true); let changed = false; const go = [];
  for (const i of [...sf.statements.filter(ts.isImportDeclaration)].reverse()) { if (path.resolve(res(f, i.moduleSpecifier.text)) !== path.resolve(from)) continue; const nb = i.importClause && i.importClause.namedBindings; if (!nb || !ts.isNamedImports(nb)) continue;
    const keep = nb.elements.filter(e => !names.includes((e.propertyName || e.name).text)); const moving = nb.elements.filter(e => names.includes((e.propertyName || e.name).text)); if (!moving.length) continue;
    go.push(...moving.map(e => e.getText())); t = t.slice(0, i.getStart()) + (keep.length ? `import { ${keep.map(e => e.getText()).join(', ')} } from '${i.moduleSpecifier.text}';` : '') + t.slice(i.getEnd()); changed = true; }
  if (f === from && need.size) go.push(...need);
  if (go.length) { const s2 = ts.createSourceFile(f, t, ts.ScriptTarget.ES2022, true); const li = s2.statements.filter(ts.isImportDeclaration).pop(); const line = `import { ${[...new Set(go)].join(', ')} } from '${relTo(f, to)}';`; const p = li ? li.getEnd() : 0; t = t.slice(0, p) + '\n' + line + t.slice(p); changed = true; }
  if (changed) { t = t.replace(/\n{3,}/g, '\n\n'); fs.writeFileSync(f, t); console.log('updated imports in', path.relative(src, f)); }
}
console.log('moved', moved.length, 'statements from', fromRel, 'to', toRel);
