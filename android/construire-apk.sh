#!/usr/bin/env bash
# Construit android/rebondor.apk à partir du dossier jeu/, sans Gradle.
# Prérequis : ANDROID_HOME avec platforms;android-35 et build-tools;35.0.0, un JDK 17+.
set -euo pipefail
cd "$(dirname "$0")"
BT="$ANDROID_HOME/build-tools/35.0.0"; JAR="$ANDROID_HOME/platforms/android-35/android.jar"
T=build; rm -rf "$T"; mkdir -p "$T/res/mipmap-xxxhdpi" "$T/res/mipmap-xhdpi" "$T/assets/jeu" "$T/classes"

cp ../jeu/index.html ../jeu/jeu.js ../jeu/*.woff2 ../jeu/*.png ../jeu/manifest.webmanifest "$T/assets/jeu/"
cp ../jeu/icone-192.png "$T/res/mipmap-xxxhdpi/ic_launcher.png"
cp ../jeu/icone-192.png "$T/res/mipmap-xhdpi/ic_launcher.png"

"$BT/aapt2" compile --dir "$T/res" -o "$T/res.zip"
"$BT/aapt2" link -o "$T/base.apk" -I "$JAR" --manifest AndroidManifest.xml -A "$T/assets" --java "$T/gen" "$T/res.zip"
javac -source 11 -target 11 -Xlint:-options -classpath "$JAR" -d "$T/classes" $(find src "$T/gen" -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 24 --output "$T" $(find "$T/classes" -name '*.class')
(cd "$T" && zip -q base.apk classes.dex)
"$BT/zipalign" -f -p 4 "$T/base.apk" "$T/aligne.apk"

# clé de signature personnelle, gardée hors du dépôt : la même clé permet d'installer les mises à jour par-dessus
if [ ! -f rebondor.keystore ]; then
  keytool -genkeypair -keystore rebondor.keystore -alias rebondor -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass rebondor -keypass rebondor -dname "CN=Rebondor" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks rebondor.keystore --ks-pass pass:rebondor --key-pass pass:rebondor --out rebondor.apk "$T/aligne.apk"
"$BT/apksigner" verify rebondor.apk && echo "APK prêt : android/rebondor.apk ($(du -h rebondor.apk | cut -f1))"
