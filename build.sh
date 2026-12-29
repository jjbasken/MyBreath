#!/bin/bash
# Builds my-breath.apk without Gradle. Run ./get-tools.sh once first.
set -euo pipefail
cd "$(dirname "$0")"; R=$PWD; export JAVA_HOME=$R/tools/jdk PATH=$R/tools/jdk/bin:$PATH
BT=$(echo tools/bt/*/); JAR=$(echo tools/plat/*/android.jar); O=build; rm -rf $O; mkdir -p $O/gen $O/cls $O/dex
"$BT/aapt2" compile --dir app/res -o $O/res.zip
"$BT/aapt2" link -o $O/a.apk -I "$JAR" --manifest app/AndroidManifest.xml ${VERSION_CODE:+--replace-version --version-code $VERSION_CODE --version-name $VERSION_NAME} --java $O/gen -A app/assets $O/res.zip
javac -nowarn --release 11 -cp "$JAR" -d $O/cls $(find app/java $O/gen -name '*.java')
java -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 29 --lib "$JAR" --output $O/dex $(find $O/cls -name '*.class')
(cd $O/dex && zip -q ../a.apk classes.dex)
"$BT/zipalign" -f -p 4 $O/a.apk $O/b.apk
# Keep signing.keystore and signing.pass private and backed up: updates only install over an app signed with the same key.
if [ ! -f signing.keystore ]; then
  [ -z "${CI:-}" ] || { echo 'No signing key'; exit 1; }
  (umask 077; head -c 18 /dev/urandom | base64 | tr -d '/+=\n' > signing.pass)
  keytool -genkeypair -keystore signing.keystore -storepass:file signing.pass -alias k -keyalg RSA -keysize 2048 -validity 20000 -dname CN=MyBreath 2>/dev/null
fi
java -jar "$BT/lib/apksigner.jar" sign --ks signing.keystore --ks-pass file:signing.pass --out my-breath.apk $O/b.apk
rm -f my-breath.apk.idsig; java -jar "$BT/lib/apksigner.jar" verify --verbose my-breath.apk | head -5; "$BT/aapt2" dump badging my-breath.apk | grep -E 'package|sdk|targetSdk|launchable|permission'; ls -l my-breath.apk
