#!/usr/bin/env bash
set -euo pipefail

# إنشاء وإصدار ملف APK لتطبيق الثيمات (Debug / Release)
# الاستخدام:
#   ./scripts/build-apk.sh debug
#   ./scripts/build-apk.sh release
#
# لتوقيع نسخة Release عبر متغيرات البيئة (بدون كتابة أي كلمات مرور داخل الكود):
#   ANDROID_KEYSTORE_PATH=/path/to/release.keystore
#   ANDROID_KEYSTORE_PASSWORD=***
#   ANDROID_KEY_ALIAS=***
#   ANDROID_KEY_PASSWORD=***

MODE="${1:-debug}"
if [[ "${MODE}" != "debug" && "${MODE}" != "release" ]]; then
  echo "الاستخدام: $0 [debug|release]"
  exit 1
fi

APP_NAME="themat-studio"
OUT_DIR="release"
mkdir -p "${OUT_DIR}"

echo "==> [1/6] فحص الأنواع وبناء نسخة الويب..."
npm run lint
npm run build

echo "==> [2/6] تثبيت حزم Capacitor مؤقتاً (--no-save) لبناء أندرويد..."
if [ ! -d "node_modules/@capacitor/core" ] || [ ! -d "node_modules/@capacitor/android" ] || [ ! -d "node_modules/@capacitor/cli" ]; then
  npm install --no-save --no-audit --no-fund \
    @capacitor/core@^7 \
    @capacitor/android@^7 \
    @capacitor/cli@^7
fi

echo "==> [3/6] تجهيز مشروع أندرويد (Capacitor)..."
if [ ! -d "android" ]; then
  npx cap add android
fi

# مزامنة ملف كتالوج الإصدارات gradle/libs.versions.toml داخل مجلد android/gradle
if [ -f "gradle/libs.versions.toml" ]; then
  mkdir -p android/gradle
  cp -f gradle/libs.versions.toml android/gradle/libs.versions.toml
fi

# نسخ ملف gradle.properties الأساسي
if [ -f "gradle.properties" ]; then
  cp -f gradle.properties android/gradle.properties
fi

# ضبط local.properties من الملف المحلي أو من متغير ANDROID_HOME / ANDROID_SDK_ROOT
if [ -f "local.properties" ]; then
  cp -f local.properties android/local.properties
elif [ -n "${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}" ]; then
  printf "sdk.dir=%s\n" "${ANDROID_SDK_ROOT:-${ANDROID_HOME}}" > android/local.properties
fi

echo "==> [4/6] مزامنة ملفات dist/ مع مشروع أندرويد..."
npx cap sync android

echo "==> [5/6] بناء حزمة APK (${MODE}) عبر Gradle..."
pushd android >/dev/null
chmod +x ./gradlew

if [[ "${MODE}" == "release" ]]; then
  if [[ -n "${ANDROID_KEYSTORE_PATH:-}" && -n "${ANDROID_KEYSTORE_PASSWORD:-}" && -n "${ANDROID_KEY_ALIAS:-}" && -n "${ANDROID_KEY_PASSWORD:-}" ]]; then
    ./gradlew assembleRelease --no-daemon --stacktrace \
      -Pandroid.injected.signing.store.file="${ANDROID_KEYSTORE_PATH}" \
      -Pandroid.injected.signing.store.password="${ANDROID_KEYSTORE_PASSWORD}" \
      -Pandroid.injected.signing.key.alias="${ANDROID_KEY_ALIAS}" \
      -Pandroid.injected.signing.key.password="${ANDROID_KEY_PASSWORD}"
  else
    echo "تنبيه: لم تُضبط متغيرات التوقيع — سيتم بناء نسخة Release غير موقّعة (unsigned)."
    ./gradlew assembleRelease --no-daemon --stacktrace
  fi
else
  ./gradlew assembleDebug --no-daemon --stacktrace
fi
popd >/dev/null

echo "==> [6/6] نسخ ملف APK النهائي وحساب البصمة SHA-256..."
APK_SOURCE="$(find "android/app/build/outputs/apk/${MODE}" -type f -name '*.apk' | head -n 1 || true)"
if [[ -z "${APK_SOURCE}" ]]; then
  echo "لم يتم العثور على ملف APK في android/app/build/outputs/apk/${MODE}"
  exit 1
fi

VERSION="$(node -e "const fs=require('node:fs'); console.log(JSON.parse(fs.readFileSync('package.json','utf8')).version)")"
FINAL_APK="${OUT_DIR}/${APP_NAME}-v${VERSION}-${MODE}.apk"
cp -f "${APK_SOURCE}" "${FINAL_APK}"

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${FINAL_APK}" | tee "${FINAL_APK}.sha256"
elif command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "${FINAL_APK}" | tee "${FINAL_APK}.sha256"
fi

echo ""
echo "تم إنشاء ملف APK بنجاح: ${FINAL_APK}"
