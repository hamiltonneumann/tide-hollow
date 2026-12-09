p='client/src/main.ts';s=open(p).read()
i=s.index("\n{\nObject.assign(charHooks")
s=s[:i]+"\n"+s[i+3:]
s=s.rstrip()[:-1].rstrip()+"\n"
open(p,'w').write(s)
