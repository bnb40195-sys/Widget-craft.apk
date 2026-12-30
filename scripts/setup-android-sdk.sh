#!/usr/bin/env bash
set -euo pipefail

# إعداد حزمة تطوير البرامج لنظام أندرويد (Android SDK Setup)
# يعمل على Linux و macOS ويقوم بتثبيت:
#   - Android Command-Line Tools
#   - platform-tools (adb)
#   - platforms;android-35
#   - build-tools;35.0.0
# ويكتب ملف local.properties تلقائياً.

COMPILE_SDK="${ANDROID_COMPILE_SDK:-35}"
BUILD_TOOLS="${ANDROID_BUILD_TOOLS:-35.0.0}"
CMDLINE_TOOLS_VERSION="${ANDROID_CMDLINE_TOOLS_VERSION:-11076708}"

OS_NAME="$(uname -s)"
case "${OS_NAME}" in
  Linux*)
    PLATFORM="linux"
    DEFAULT_SDK_DIR="${HOME}/Android/Sdk"
    ;;
  Darwin*)
    PLATFORM="mac"
    DEFAULT_SDK_DIR="${HOME}/Library/Android/sdk"
    ;;
  *)
    echo "نظام التشغيل غير مدعوم تلقائياً (${OS_NAME}). ثبّت Android Studio يدوياً واضبط ANDROID_HOME."
    exit 1
    ;;
esac

SDK_ROOT="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-${DEFAULT_SDK_DIR}}}"
CMDLINE_DIR="${SDK_ROOT}/cmdline-tools/latest"

echo "==> مسار Android SDK: ${SDK_ROOT}"
mkdir -p "${SDK_ROOT}/cmdline-tools"

if [ ! -x "${CMDLINE_DIR}/bin/sdkmanager" ]; then
  TMP_ZIP="$(mktemp -t cmdline-tools-XXXXXX.zip)"
  TMP_EXTRACT="$(mktemp -d -t cmdline-extract-XXXXXX)"
  trap 'rm -rf "${TMP_ZIP}" "${TMP_EXTRACT}"' EXIT

  DOWNLOAD_URL="https://dl.google.com/android/repository/commandlinetools-${PLATFORM}-${CMDLINE_TOOLS_VERSION}_latest.zip"
  echo "==> جارٍ تنزيل Android Command-Line Tools..."
  curl -fsSL "${DOWNLOAD_URL}" -o "${TMP_ZIP}"
  unzip -q "${TMP_ZIP}" -d "${TMP_EXTRACT}"

  rm -rf "${CMDLINE_DIR}"
  mv "${TMP_EXTRACT}/cmdline-tools" "${CMDLINE_DIR}"
fi

export ANDROID_HOME="${SDK_ROOT}"
export ANDROID_SDK_ROOT="${SDK_ROOT}"
export PATH="${CMDLINE_DIR}/bin:${SDK_ROOT}/platform-tools:${PATH}"

echo "==> الموافقة على تراخيص Android SDK..."
yes | sdkmanager --licenses >/dev/null || true

echo "==> تثبيت الحزم الأساسية (platform-tools, android-${COMPILE_SDK}, build-tools;${BUILD_TOOLS})..."
sdkmanager \
  "platform-tools" \
  "platforms;android-${COMPILE_SDK}" \
  "build-tools;${BUILD_TOOLS}"

echo "==> إنشاء ملف local.properties..."
printf "sdk.dir=%s\n" "${SDK_ROOT}" > local.properties

echo ""
echo "تم إعداد Android SDK بنجاح!"
echo "أضف المتغيرات التالية إلى ملف الصدفة (.bashrc / .zshrc):"
echo "  export ANDROID_HOME=\"${SDK_ROOT}\""
echo "  export ANDROID_SDK_ROOT=\"${SDK_ROOT}\""
echo "  export PATH=\"\$ANDROID_HOME/cmdline-tools/latest/bin:\$ANDROID_HOME/platform-tools:\$PATH\""
