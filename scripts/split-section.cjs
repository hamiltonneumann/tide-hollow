// Usage: node scripts/split-section.cjs "<first header text>" "<last header text or ''>" <target.ts> "<module comment>" [--dry] [--skip name,name]  (plain statements in the range move too)
// Moves everything in those sections of main.ts (declarations and plain statements) with split.cjs.
const { execFileSync } = require('child_process'); const path = require('path');
const [h1, h2, target, header, ...rest] = process.argv.slice(2); const dry = rest.includes('--dry');
const skip = (rest[rest.indexOf('--skip') + 1] || '').split(',').filter(Boolean);
const cwd = path.resolve(__dirname, '..');
const r = execFileSync('sh', ['scripts/range.sh', h1, h2 || ''], { cwd }).toString().trim().split(' ');
const out = execFileSync('node', ['scripts/section.cjs', ...r], { cwd }).toString().trim().split('\n');
const names = (out[0].startsWith('STMT') ? '' : out[0]).split(' ').filter(n => n && !skip.includes(n));
const stmts = out.filter(l => l.startsWith('STMT ')).map(l => JSON.parse(l.slice(5)));
const args = ['scripts/split.cjs', target, ...names, '--lines', r[0], r[1], '--header', header]; if (dry) args.push('--dry');
try { console.log(execFileSync('node', args, { cwd }).toString().trim()); } catch (e) { console.log(e.stdout.toString()); process.exit(1); }
