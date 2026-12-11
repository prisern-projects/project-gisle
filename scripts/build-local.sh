#!/usr/bin/env bash
# Builds the APK without Gradle or the Android SDK, using Debian/Ubuntu packages:
#   apt-get install aapt apksigner zipalign dalvik-exchange
# plus an android.jar (platform 36): ANDROID_JAR=/path/to/android.jar scripts/build-local.sh
# The normal build is GitHub Actions (Gradle); this is for building where Google's servers are unreachable.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_JAR:?set ANDROID_JAR to an android.jar (API 36)}"
VERSION="$(tr -d '[:space:]' < VERSION)"
IFS=. read -r MA MI PA <<< "$VERSION"
CODE=$((MA * 10000 + MI * 100 + PA))
OUT=build/local
rm -rf "$OUT" && mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/assets" dist

cp -r web/. "$OUT/assets/"
# Gradle adds the package name from build.gradle's namespace; aapt needs it in the manifest.
sed 's#<manifest xmlns:android="http://schemas.android.com/apk/res/android">#<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="no.prisern.gisle">#' \
  app/src/main/AndroidManifest.xml > "$OUT/AndroidManifest.xml"
aapt package -f -M "$OUT/AndroidManifest.xml" -S app/src/main/res -A "$OUT/assets" -I "$ANDROID_JAR" \
  -J "$OUT/gen" -F "$OUT/unsigned.apk" \
  --min-sdk-version 26 --target-sdk-version 36 --version-code "$CODE" --version-name "$VERSION" \
  --custom-package no.prisern.gisle

mkdir -p "$OUT/gen/no/prisern/gisle"
cat > "$OUT/gen/no/prisern/gisle/BuildConfig.java" <<JAVA
package no.prisern.gisle;
public final class BuildConfig {
    public static final String VERSION_NAME = "$VERSION";
    public static final int VERSION_CODE = $CODE;
    public static final String UPDATE_REPO = "prisern-projects/project-gisle";
}
JAVA

javac -nowarn -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -d "$OUT/classes" \
  $(find app/src/main/java "$OUT/gen" -name '*.java') 2>&1 | grep -v "^warning\|^Note\|^[0-9]* warning" || true
dalvik-exchange --dex --min-sdk-version=26 --output="$OUT/classes.dex" "$OUT/classes"

(cd "$OUT" && zip -q unsigned.apk classes.dex)
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
apksigner sign --ks signing/gisle-release.jks --ks-pass pass:gisleapp --ks-key-alias gisle --key-pass pass:gisleapp \
  --min-sdk-version 26 --out "dist/Gisle-$VERSION.apk" "$OUT/aligned.apk"
apksigner verify --verbose "dist/Gisle-$VERSION.apk" | head -5
echo "Built dist/Gisle-$VERSION.apk"
