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

echo "==> [1/5] فحص الأنواع وبناء نسخة الويب..."
npm run lint
npm run build

echo "==> [2/5] تجهيز مشروع أندرويد (Capacitor)..."
if [ ! -d "android" ]; then
  npx --yes @capacitor/cli@^6 add android
fi

# مزامنة ملف كتالوج الإصدارات gradle/libs.versions.toml داخل مجلد android/gradle
mkdir -p android/gradle
cp -f gradle/libs.versions.toml android/gradle/libs.versions.toml

# نسخ ملف gradle.properties الأساسي إذا لم يكن موجوداً
if [ -f gradle.properties ]; then
  cp -f gradle.properties android/gradle.properties
fi

# نسخ local.properties إذا تم إنشاؤه بواسطة scripts/setup-android-sdk.sh
if [ -f local.properties ]; then
  cp -f local.properties android/local.properties
fi

echo "==> [3/5] مزامنة ملفات dist/ مع مشروع أندرويد..."
npx --yes @capacitor/cli@^6 sync android

echo "==> [4/5] بناء حزمة APK (${MODE}) عبر Gradle..."
pushd android >/dev/null
chmod +x ./gradlew

if [[ "${MODE}" == "release" ]]; then
  if [[ -n "${ANDROID_KEYSTORE_PATH:-}" && -n "${ANDROID_KEYSTORE_PASSWORD:-}" && -n "${ANDROID_KEY_ALIAS:-}" && -n "${ANDROID_KEY_PASSWORD:-}" ]]; then
    ./gradlew assembleRelease \
      -Pandroid.injected.signing.store.file="${ANDROID_KEYSTORE_PATH}" \
      -Pandroid.injected.signing.store.password="${ANDROID_KEYSTORE_PASSWORD}" \
      -Pandroid.injected.signing.key.alias="${ANDROID_KEY_ALIAS}" \
      -Pandroid.injected.signing.key.password="${ANDROID_KEY_PASSWORD}"
  else
    echo "تنبيه: لم تُضبط متغيرات التوقيع — سيتم بناء نسخة Release غير موقّعة (unsigned)."
    ./gradlew assembleRelease
  fi
else
  ./gradlew assembleDebug
fi
popd >/dev/null

echo "==> [5/5] نسخ ملف APK النهائي وحساب البصمة SHA-256..."
APK_SOURCE="$(find "android/app/build/outputs/apk/${MODE}" -type f -name '*.apk' | head -n 1 || true)"
if [[ -z "${APK_SOURCE}" ]]; then
  echo "لم يتم العثور على ملف APK في android/app/build/outputs/apk/${MODE}"
  exit 1
fi

VERSION="$(node -p "require('./package.json').version")"
FINAL_APK="${OUT_DIR}/${APP_NAME}-v${VERSION}-${MODE}.apk"
cp -f "${APK_SOURCE}" "${FINAL_APK}"

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${FINAL_APK}" | tee "${FINAL_APK}.sha256"
elif command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "${FINAL_APK}" | tee "${FINAL_APK}.sha256"
fi

echo ""
echo "تم إنشاء ملف APK بنجاح: ${FINAL_APK}"
