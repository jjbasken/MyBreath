#!/bin/bash
# Runs every test at once. Needs Firefox, Python 3 and ./get-tools.sh.
cd "$(dirname "$0")/.."; T=${1:-$(mktemp -d)}; mkdir -p "$T"; J=tools/jdk/bin; bad=0
for p in patterns flows looks lock; do timeout 120 python3 test/run.py $p "$T/$p" > "$T/$p.log" 2>&1 & done
{ $J/javac -d "$T/cls" app/java/io/github/jjbasken/mybreath/Release.java test/ReleaseTest.java && $J/java -cp "$T/cls" io.github.jjbasken.mybreath.ReleaseTest; } > "$T/updater.log" 2>&1 &
wait
for p in patterns flows looks lock updater; do
  if grep -q '^failures: 0' "$T/$p.log"; then echo "ok   $p ($(grep -c ^PASS "$T/$p.log") checks)"; else echo "FAIL $p"; grep -v ^PASS "$T/$p.log" | tail -20; bad=1; fi
done
exit $bad
