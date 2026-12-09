// Usage: node scripts/split.cjs <target, relative to client/src, e.g. world/permits.ts> name1 name2 ...
//          [--stmt "start of a top-level statement"]... [--lines from to: every plain statement in that range] [--header "comment text"] [--dry]
// Moves whole top-level declarations (and any --stmt statements) out of client/src/main.ts into a module.
// Unlike move-out.cjs, the moved code may keep using things that stay in main.ts: main.ts exports them and the
// module imports them back (a cycle through the entry module, which ES modules allow). It refuses when that is unsafe:
//  - moved code runs (at load, outside any function) something that is still declared in main.ts: that would hit it
//    before main.ts has set it up;
//  - moved code assigns a `let` that stays in main.ts, or main.ts assigns a `let` that moves (an import can't be
//    assigned): move it onto a state object first (move-to-state.cjs).
// Other modules that imported a moved name from main.ts are pointed at the new module.
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '..'); const src = path.join(root, 'client/src'); const file = path.join(src, 'main.ts');
const args = process.argv.slice(2); const target = args.shift(); const names = new Set(); const stmts = []; let dry = false, header = '', lines = null;
for (let i = 0; i < args.length; i++) { if (args[i] === '--stmt') stmts.push(args[++i]); else if (args[i] === '--header') header = args[++i]; else if (args[i] === '--dry') dry = true; else if (args[i] === '--lines') { lines = [+args[++i], +args[++i]]; } else names.add(args[i]); }
const tpath = path.join(src, target);
const program = ts.createProgram([file], { allowJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler });
const sf = program.getSourceFile(file); const checker = program.getTypeChecker(); const text = sf.getFullText();

// top-level statements of main.ts and the names each declares
const declNames = st => {
  if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) return st.name ? [st.name.text] : [];
  if (ts.isVariableStatement(st)) { const out = []; const bind = n => { if (ts.isIdentifier(n)) out.push(n.text); else for (const e of n.elements) if (!ts.isOmittedExpression(e)) bind(e.name); }; for (const d of st.declarationList.declarations) bind(d.name); return out; }
  return [];
};
const isLet = st => ts.isVariableStatement(st) && !(st.declarationList.flags & ts.NodeFlags.Const);
const top = sf.statements.filter(s => !ts.isImportDeclaration(s));
const declOf = new Map(); // top-level declaration node (VariableDeclaration / binding element / FunctionDeclaration) -> statement
for (const st of top) {
  if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) declOf.set(st, st);
  if (ts.isVariableStatement(st)) { const bind = n => { declOf.set(n, st); if (!ts.isIdentifier(n.name)) for (const e of n.name.elements) if (!ts.isOmittedExpression(e)) bind(e); }; for (const d of st.declarationList.declarations) bind(d); }
}
const moved = []; const seen = new Set();
for (const st of top) {
  const dn = declNames(st);
  if (dn.length && dn.some(n => names.has(n))) {
    const miss = dn.filter(n => !names.has(n)); if (miss.length) throw new Error('statement also declares ' + miss.join(', ') + ' (list it too)');
    moved.push(st); dn.forEach(n => seen.add(n));
  } else if (stmts.some(s => st.getText().startsWith(s))) moved.push(st);
  else if (lines && !ts.isImportDeclaration(st)) { const ln = sf.getLineAndCharacterOfPosition(st.getStart()).line + 1; if (ln >= lines[0] && ln <= lines[1]) moved.push(st); } // --lines: every plain statement in that range
}
for (const n of names) if (!seen.has(n)) throw new Error('no top-level declaration named ' + n);
if (stmts.length && moved.filter(s => !declNames(s).length).length !== stmts.length) throw new Error('each --stmt must match exactly one statement');
const movedSet = new Set(moved);

// where does identifier `id` point? -> {kind:'main', st, name} | {kind:'import', spec, name} | null
function resolve(id) {
  let sym = ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id ? checker.getShorthandAssignmentValueSymbol(id.parent) : checker.getSymbolAtLocation(id);
  if (!sym || !sym.declarations || !sym.declarations.length) return null;
  const d = sym.declarations[0];
  if (d.getSourceFile() !== sf) return null;
  if (ts.isNamespaceImport(d)) return { kind: 'import', ns: true, spec: d.parent.parent.moduleSpecifier.text, name: d.name.text, local: d.name.text };
  if (ts.isImportClause(d)) return { kind: 'import', def: true, spec: d.parent.moduleSpecifier.text, name: d.name.text, local: d.name.text };
  if (ts.isImportSpecifier(d)) return { kind: 'import', spec: d.parent.parent.parent.moduleSpecifier.text, name: (d.propertyName || d.name).text, local: d.name.text };
  const st = declOf.get(d); if (st) return { kind: 'main', st, name: id.text };
  return null;
}
const isWrite = id => { const p = id.parent; return (ts.isBinaryExpression(p) && p.left === id && p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment) || ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)); };
const fnLike = n => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n) || ts.isConstructorDeclaration(n);
const iife = n => { let c = n, q = n.parent; while (q && ts.isParenthesizedExpression(q)) { c = q; q = q.parent; } return !!q && (ts.isCallExpression(q) || ts.isNewExpression(q)) && q.expression === c; };
function eager(id, st) { for (let n = id.parent; n && n !== st.parent; n = n.parent) { if (fnLike(n) && !iife(n)) return false; if (n === st) return true; } return true; } // a function run on the spot (IIFE) counts as load time
function idents(node, f) { (function walk(n) { if (ts.isIdentifier(n)) { const p = n.parent; if (p && (ts.isPropertyAccessExpression(p) && p.name === n || ts.isPropertyAssignment(p) && p.name === n || ts.isMethodDeclaration(p) && p.name === n || ts.isPropertyDeclaration(p) && p.name === n || ts.isGetAccessor(p) && p.name === n || ts.isSetAccessor(p) && p.name === n || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p))) return; f(n); } ts.forEachChild(n, walk); })(node); }

const problems = []; const fromMain = new Map(); const fromImport = new Map(); // name -> spec
for (const st of moved) idents(st, id => {
  const r = resolve(id); if (!r) return;
  if (r.kind === 'import') { fromImport.set(r.local, r); return; }
  if (movedSet.has(r.st)) return;
  if (ts.isFunctionDeclaration(st) && st.name === id) return;
  fromMain.set(r.name, r.st);
  const callee = ts.isCallExpression(id.parent) && id.parent.expression === id || ts.isNewExpression(id.parent) && id.parent.expression === id || ts.isTaggedTemplateExpression(id.parent);
  if (eager(id, st) && (!ts.isFunctionDeclaration(r.st) || callee)) problems.push(`runs ${r.name} at load, which stays in main.ts: ${st.getText().slice(0, 70)}`);
  if (isWrite(id) && isLet(r.st)) problems.push(`assigns ${r.name}, a let that stays in main.ts (move it to a state object first)`);
});
const usedMoved = new Set();
for (const st of top) if (!movedSet.has(st)) idents(st, id => {
  const r = resolve(id); if (!r || r.kind !== 'main' || !movedSet.has(r.st)) return;
  usedMoved.add(r.name);
  if (isWrite(id) && isLet(r.st)) problems.push(`main.ts assigns ${r.name}, a let that would move (move it to a state object first)`);
});
// moved lets assigned in moved code are fine (live bindings); side-effect statements that the rest of main.ts depends on keep their order relative to each other
if (problems.length) { console.log('refused:\n  ' + [...new Set(problems)].join('\n  ')); process.exit(1); }

const rel = (fromFile, spec) => { // a specifier written in main.ts, re-written relative to another file
  if (!spec.startsWith('.')) return spec;
  let r = path.relative(path.dirname(fromFile), path.resolve(src, spec)).replace(/\\/g, '/'); return r.startsWith('.') ? r : './' + r;
};
const relTo = (fromFile, toFile) => { let r = path.relative(path.dirname(fromFile), toFile).replace(/\\/g, '/').replace(/\.ts$/, ''); return r.startsWith('.') ? r : './' + r; };
console.log('moving', moved.length, 'statements;', fromMain.size, 'names stay in main.ts and get exported:', [...fromMain.keys()].join(' ') || '-');
console.log('main.ts still uses', usedMoved.size, 'of the moved names');
if (dry) process.exit(0);

// 1. main.ts: drop moved statements, export what the module needs, import what main uses from the module
const edits = [];
for (const st of moved) edits.push({ s: st.getFullStart(), e: st.getEnd(), t: '' }); // with its leading comments, which move too
const exportSts = new Set(fromMain.values());
for (const st of exportSts) { if (st.modifiers && st.modifiers.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) continue; edits.push({ s: st.getStart(), e: st.getStart(), t: 'export ' }); }
edits.sort((a, b) => b.s - a.s);
let out = text; for (const e of edits) out = out.slice(0, e.s) + e.t + out.slice(e.e);
const modSpec = './' + target.replace(/\.ts$/, '');
const movedExports = moved.flatMap(declNames);
if (usedMoved.size) { const lastImp = [...sf.statements].filter(ts.isImportDeclaration).pop(); const at = out.indexOf(lastImp.getText()) + lastImp.getText().length; out = out.slice(0, at) + `\nimport { ${[...usedMoved].join(', ')} } from '${modSpec}';` + out.slice(at); }
out = out.replace(/\n{3,}/g, '\n\n');

// 2. the module
const imports = new Map(); // spec -> [names]
const add = (spec, nm) => { if (!imports.has(spec)) imports.set(spec, []); if (!imports.get(spec).includes(nm)) imports.get(spec).push(nm); };
for (const [local, r] of fromImport) if (!r.ns && !r.def) add(rel(tpath, r.spec), r.name === local ? local : `${r.name} as ${local}`);
for (const nm of fromMain.keys()) add(relTo(tpath, file), nm);
const nsImports = [...fromImport.values()].filter(r => r.ns || r.def).map(r => r.ns ? `import * as ${r.local} from '${rel(tpath, r.spec)}';` : `import ${r.local} from '${rel(tpath, r.spec)}';`);
const body = moved.map(st => { const lead = text.slice(st.getFullStart(), st.getStart()).replace(/^\s*\n/, ''); const t = st.getText(); return lead + (declNames(st).length && !/^export /.test(t) ? 'export ' + t : t); }).join('\n');
const head = ['// @ts-nocheck', header ? `/* ${header} */` : '', ...nsImports, ...[...imports].map(([s, n]) => `import { ${n.join(', ')} } from '${s}';`)].filter(Boolean).join('\n');
const existing = fs.existsSync(tpath) ? fs.readFileSync(tpath, 'utf8').trimEnd() + '\n\n' : '';
if (existing) throw new Error(target + ' already exists: pick a new file');
fs.mkdirSync(path.dirname(tpath), { recursive: true });
fs.writeFileSync(tpath, head + '\n\n' + body + '\n');
fs.writeFileSync(file, out);

// 3. other modules that imported a moved name from main.ts
const all = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.ts$/.test(f.name) && p !== file && p !== tpath) all.push(p); } })(src);
for (const f of all) {
  let t = fs.readFileSync(f, 'utf8'); const mainSpec = relTo(f, file); const re = new RegExp(`import \\{([^}]*)\\} from '${mainSpec.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}';`);
  const m = t.match(re); if (!m) continue;
  const list = m[1].split(',').map(s => s.trim()).filter(Boolean); const go = list.filter(n => movedExports.includes(n.split(' as ')[0])); if (!go.length) continue;
  const stay = list.filter(n => !go.includes(n));
  t = t.replace(re, (stay.length ? `import { ${stay.join(', ')} } from '${mainSpec}';\n` : '') + `import { ${go.join(', ')} } from '${relTo(f, tpath)}';`);
  fs.writeFileSync(f, t); console.log('re-pointed', go.length, 'imports in', path.relative(src, f));
}
console.log('wrote', target);
