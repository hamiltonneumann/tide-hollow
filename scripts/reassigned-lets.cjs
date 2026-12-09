// Lists main.ts top-level `let`s that are assigned anywhere after their declaration (candidates for move-to-state)
const ts = require('typescript'); const path = require('path');
const file = path.resolve(__dirname, '../client/src/main.ts');
const program = ts.createProgram([file], { allowJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler });
const sf = program.getSourceFile(file), checker = program.getTypeChecker();
const lets = new Map();
for (const st of sf.statements) if (ts.isVariableStatement(st) && !(st.declarationList.flags & ts.NodeFlags.Const)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) lets.set(checker.getSymbolAtLocation(d.name), d.name.text);
const hit = new Set();
(function walk(n) {
  const w = x => { if (ts.isIdentifier(x)) { const s = checker.getSymbolAtLocation(x); if (lets.has(s)) hit.add(lets.get(s)); } else if (ts.isArrayLiteralExpression(x)) x.elements.forEach(w); else if (ts.isObjectLiteralExpression(x)) x.properties.forEach(p => w(ts.isShorthandPropertyAssignment(p) ? p.name : p.initializer)); else if (ts.isParenthesizedExpression(x)) w(x.expression); };
  if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) w(n.left);
  if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) w(n.operand);
  if ((ts.isForOfStatement(n) || ts.isForInStatement(n)) && !ts.isVariableDeclarationList(n.initializer)) w(n.initializer);
  ts.forEachChild(n, walk);
})(sf);
console.log([...hit].join(' '));
console.error('lets:', lets.size, 'reassigned:', hit.size);
