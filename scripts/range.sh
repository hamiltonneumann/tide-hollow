#!/bin/sh
# Usage: scripts/range.sh "<header text>" ["<last header text, if several sections go together>"] -> "from to" line numbers in main.ts
f=client/src/main.ts
a=$(grep -n "^/\* ---------- $1" $f | head -1 | cut -d: -f1)
l=${2:-$1}; b0=$(grep -n "^/\* ---------- $l" $f | head -1 | cut -d: -f1)
b=$(grep -n "^/\* ----------" $f | awk -F: -v s=$b0 '$1>s{print $1-1; exit}')
[ -z "$b" ] && b=$(wc -l < $f)
echo $a $b
