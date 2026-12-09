// Usage: node scripts/section.cjs <fromLine> <toLine>  -> the top-level names declared in that line range of main.ts,
// and the starts of any other statements (to pass to split.cjs as --stmt)
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const file = path.resolve(__dirname, '../client/src/main.ts'); const [a, b] = process.argv.slice(2).map(Number);
const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true);
const names = [], other = [];
for (const st of sf.statements) {
  const line = sf.getLineAndCharacterOfPosition(st.getStart()).line + 1; if (line < a || line > b || ts.isImportDeclaration(st)) continue;
  if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) names.push(st.name.text);
  else if (ts.isVariableStatement(st)) { const bind = n => { if (ts.isIdentifier(n)) names.push(n.text); else for (const e of n.elements) if (!ts.isOmittedExpression(e)) bind(e.name); }; for (const d of st.declarationList.declarations) bind(d.name); }
  else other.push(st.getText().slice(0, 60));
}
console.log(names.join(' ')); for (const o of other) console.log('STMT', JSON.stringify(o));
