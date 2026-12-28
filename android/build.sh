#!/usr/bin/env bash
# Rebuild and sign the Hodory Android wrapper (com.zecom.hodory).
#
# Needs: JDK 17 and Android SDK build-tools 34.0.0 + platforms;android-34,
# normally at $HOME/jdk17 and $HOME/android-sdk.
#
# The signing keystore is NOT in this repo. Put it at keys/hodory-release.jks with
# its store/key password in keys/pass.txt (alias: hodory), or pass the password as
# HODORY_KEY_PASS. The key itself lives in the owner's vault as
# "Hodory web APK signing key (com.zecom.hodory)".
set -euo pipefail
export JAVA_HOME=${JAVA_HOME:-$HOME/jdk17}
export ANDROID_HOME=${ANDROID_HOME:-$HOME/android-sdk}
export PATH=$JAVA_HOME/bin:$PATH
BT=$ANDROID_HOME/build-tools/34.0.0
AJ=$ANDROID_HOME/platforms/android-34/android.jar
cd "$(dirname "$0")"
OUT=${1:-../hodory.apk}

[ -f keys/hodory-release.jks ] || { echo "missing keys/hodory-release.jks (see header)"; exit 1; }
# the launcher icon lives at the repo root as icon-192.png, next to the web app
mkdir -p res/mipmap-xxxhdpi
[ -f res/mipmap-xxxhdpi/ic_launcher.png ] || cp ../icon-192.png res/mipmap-xxxhdpi/ic_launcher.png
PASS=${HODORY_KEY_PASS:-$(cat keys/pass.txt)}

rm -rf build && mkdir -p build/classes
$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I "$AJ" --manifest AndroidManifest.xml -R build/res.zip --auto-add-overlay
javac -source 8 -target 8 -bootclasspath "$AJ" -classpath "$AJ" -d build/classes java/com/zecom/hodory/MainActivity.java
$BT/d8 --lib "$AJ" --min-api 23 --output build build/classes/com/zecom/hodory/*.class
cp build/base.apk build/unsigned.apk
(cd build && zip -q -X unsigned.apk classes.dex)
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
$BT/apksigner sign --ks keys/hodory-release.jks --ks-pass pass:"$PASS" --key-pass pass:"$PASS" \
  --ks-key-alias hodory --out "$OUT" build/aligned.apk
$BT/apksigner verify --print-certs "$OUT" | head -3
echo "built $OUT"
