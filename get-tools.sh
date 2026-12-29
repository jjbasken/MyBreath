#!/bin/bash
# Downloads JDK 17 and the two Android SDK pieces the build needs into tools/ (about 600 MB unpacked).
# By running this you accept the Android SDK licence: https://developer.android.com/studio/terms
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p tools; cd tools
case $(uname -m) in x86_64) A=x64;; aarch64) A=aarch64;; *) echo "Unsupported machine: $(uname -m)"; exit 1;; esac
G=https://dl.google.com/android/repository
if [ ! -x jdk/bin/javac ]; then
  curl -fL --retry 3 -o jdk.tgz "https://api.adoptium.net/v3/binary/latest/17/ga/linux/$A/jdk/hotspot/normal/eclipse" & j=$!
fi
get() { # file, sha1, folder
  [ -d "$3" ] && return
  curl -fL --retry 3 -o "$1" "$G/$1"; echo "$2  $1" | sha1sum -c; mkdir "$3.part"; unzip -q "$1" -d "$3.part"; mv "$3.part" "$3"; rm "$1"
}
get build-tools_r36_linux.zip b0b6376977657e8ad9b969bacf4093601da2c6fb bt
get platform-36_r02.zip 2c1a80dd4d9f7d0e6dd336ec603d9b5c55a6f576 plat
if [ -n "${j:-}" ]; then wait "$j"; rm -rf jdk; mkdir jdk; tar xzf jdk.tgz -C jdk --strip-components=1; rm jdk.tgz; fi
echo "Ready. Now run ./build.sh"
