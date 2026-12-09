#!/bin/sh
# Usage: scripts/probe.sh client/src/x/y.ts -> names the file uses but neither declares nor imports (type checking is off in these files, so tsc won't say)
f="$1"; p="$(dirname "$f")/__probe_$(basename "$f")"
sed 's#^// @ts-nocheck##' "$f" > "$p"
npx tsc --noEmit -p tsconfig.json 2>&1 | grep "__probe_" | grep -E "TS2304|TS2552|TS2592|TS2591|TS2580|TS2582|TS2305|TS2724|TS2614|TS2686" | grep -oE "(name|member|has no exported member( named)?) '[^']+'" | sort | uniq -c
rm -f "$p"
