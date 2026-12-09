# Usage: python3 scripts/state-fields.py "doc comment" name1 name2 ...
# Adds loosely typed fields to GameState in client/src/core/state.ts (run move-to-state.cjs for the same names first).
import sys,re
doc,names=sys.argv[1],sys.argv[2:]
p='client/src/core/state.ts';s=open(p).read()
i=s.index('\n}\n\nexport const game')
s=s[:i]+f"\n  /** {doc} */\n"+''.join(f"  {n}: any;\n" for n in names).rstrip('\n')+s[i:]
j=s.index('\n};',s.index('export const game'))
s=s[:j]+"\n  "+', '.join(f"{n}: undefined" for n in names)+','+s[j:]
open(p,'w').write(s)
