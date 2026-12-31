# الثيمات — استوديو الثيمات والويدجات والأدوات

تطبيق ويب متكامل باللغة العربية (`RTL`) والإنجليزية (`LTR`) لتخصيص الشاشة الرئيسية وإدارة الويدجات، الاختصارات، تغيير الأيقونات، مركز الإشعارات والتحكم، لوحة المفاتيح، التنبيهات، الخلفيات، مشغل الفيديو، مركز التنزيلات واستخراج الصوت، المنظف والحماية، والخزنة السرية — مع إعداد جاهز لإعداد حزمة تطوير البرامج لنظام أندرويد (`Android SDK`) وبناء وإصدار ملف `APK`.

---

## الأقسام الرئيسية

- **الويدجات (`Home`, `AllWidgets`, `WidgetEditor`, `WidgetImport`)**: ويدجات تفاعلية متعددة (الساعات، مواقيت الصلاة، التقويم الهجري، الطقس، القرآن، التسبيح، الملاحظات، البطارية والتخزين...) مع محرر كامل واستيراد/تصدير JSON.
- **اختصارات التطبيقات (`ShortcutsStudio`)**: تنظيم الاختصارات النشطة وغير النشطة بتصميم حديث، مع محرر أشكال وألوان وشريط وصول سريع.
- **تغيير أيقونات التطبيقات (`IconChanger`)**: تخصيص شكل ولون وشعار أيقونات التطبيقات أو استيراد صور من المعرض.
- **مركز الإشعارات والتحكم (`ControlCenter`)**: قوالب متعددة (زجاج سائل، وردي لطيف، معدني، كلاسيك، ستايل ذكي...) مع لوحة تحكم عائمة.
- **لوحة المفاتيح (`KeyboardStudio`)**: استوديو تصميم لوحة مفاتيح عربية/إنجليزية/إيموجي بثيمات مخصصة وأصوات نقر ومقتطفات محفوظة.
- **تحويل التطبيقات والتطبيقات المزدوجة (`AppConverter`)**: إدارة تشغيل التطبيقات في الخلفية والظهور فوق التطبيقات الأخرى والتطبيقات المزدوجة.
- **التنبيهات (`AlertsStudio`)**: جدولة التنبيهات بالأيام المخصصة وقوالب أوقات الصلاة والأذكار.
- **الخلفيات (`WallpaperStudio`)**: رفع صور من الجهاز وتوليد خلفيات هندسية وتدرجات لونية.
- **مشغل الفيديوهات (`VideoPlayer`)**: تشغيل ملفات الفيديو المحلية والروابط المباشرة و`HLS` و`YouTube` مع صلاحية تحكم لتشغيل الروابط الخارجية.
- **مركز التنزيلات (`MediaDownloader`)**: تحليل نوع الوسيط والرابط مباشرةً وتنزيل الملفات، واستخراج الصوت الحقيقي (`MP3` / `M4A` / `WAV` / `FLAC`) من روابط الفيديو المباشرة عبر `ffmpeg`.
- **المنظف والحماية والتسريع (`Cleaner`)**: تنظيف المهملات، فحص الفيروسات والأمان، وأدوات تسريع الأداء.
- **الخزنة السرية (`HiddenAppsVault`)**: حماية برمز PIN لإخفاء الاختصارات وحفظ الملفات والصور والفيديوهات محلياً.
- **الإعدادات (`Settings`)**: تبديل اللغة، نوع الأرقام، نظام `12/24` ساعة، والمظهر.

---

## التشغيل المحلي (الويب)

```bash
npm install
npm run dev
```

يعمل الخادم على المنفذ `3000` (`http://localhost:3000`).

لفحص الأنواع وبناء نسخة الإنتاج:

```bash
npm run lint
npm run build
```

---

## هيكل ملفات أندرويد وسير العمل (CI/CD)

| الملف | الوصف |
| :--- | :--- |
| `gradle/libs.versions.toml` | كتالوج إصدارات Gradle (AGP، Kotlin، AndroidX، Material، وإصدارات `minSdk/targetSdk/compileSdk`). |
| `gradle.properties` | إعدادات Gradle العامة (`AndroidX`, الذاكرة, التخزين المؤقت). |
| `local.properties.example` | مثال لإعداد مسار `Android SDK` محلياً. |
| `capacitor.config.json` | إعدادات تغليف نسخة الإنتاج (`dist/`) إلى تطبيق أندرويد. |
| `scripts/setup-android-sdk.sh` | سكربت تثبيت وإعداد `Android SDK` وتوليد `local.properties`. |
| `scripts/build-apk.sh` | سكربت إنشاء وإصدار ملف `APK` (`debug` أو `release`) مع حساب بصمة `SHA-256`. |
| `.github/workflows/build-and-release-apk.yml` | سير عمل GitHub Actions لفحص الويب، إعداد Android SDK، بناء `APK`، ونشر GitHub Releases. |

---

## 1) إعداد حزمة تطوير البرامج لنظام أندرويد (Android SDK)

### المتطلبات المسبقة
- **Java JDK 21** (متوافق مع Capacitor 7 و Android API 35)
- **Node.js 20+**
- `curl` و `unzip`

### التشغيل التلقائي (Linux / macOS)

```bash
chmod +x scripts/setup-android-sdk.sh
./scripts/setup-android-sdk.sh
```

يقوم السكربت تلقائياً بتثبيت:
- `Android Command-Line Tools`
- `platform-tools` (`adb`)
- `platforms;android-35`
- `build-tools;35.0.0`

كما يولّد ملف `local.properties` بمسار الـ SDK مباشرةً.

> على نظام Windows يُنصح بتثبيت **Android Studio** ونسخ `local.properties.example` إلى `local.properties` مع ضبط `sdk.dir`.

---

## 2) إنشاء وإصدار ملف APK محلياً

### نسخة التجربة (Debug)
```bash
chmod +x scripts/build-apk.sh
./scripts/build-apk.sh debug
```

### نسخة الإصدار (Release)
لتوقيع نسخة Release، اضبط متغيرات البيئة التالية ثم شغّل السكربت:

```bash
export ANDROID_KEYSTORE_PATH="/path/to/release.keystore"
export ANDROID_KEYSTORE_PASSWORD="your_store_password"
export ANDROID_KEY_ALIAS="your_key_alias"
export ANDROID_KEY_PASSWORD="your_key_password"

./scripts/build-apk.sh release
```

ستجد ملف الـ APK النهائي وبصمة `SHA-256` داخل المجلد `release/`.

---

## 3) سير العمل التلقائي (GitHub Actions)

يعمل ملف `.github/workflows/build-and-release-apk.yml` تلقائياً عند:
- الدفع (`push`) إلى الفرع `main` أو `master`: يفحص ويبني نسخة الويب ثم يولّد `Debug APK` ويرفعه كـ Artifact.
- إنشاء وسم إصدار (`git tag v1.0.0 && git push origin v1.0.0`): يبني `Release APK` وينشئ **GitHub Release** تلقائياً مرفقاً بملف الـ APK وبصمة `SHA-256`.
- التشغيل اليدوي (`workflow_dispatch`): مع اختيار `debug` أو `release`.

### الأسرار المطلوبة لتوقيع Release في GitHub Secrets
أضف القيم التالية في **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64`: محتوى ملف `.keystore` مشفراً بـ Base64 (`base64 -w0 release.keystore`).
- `ANDROID_KEYSTORE_PASSWORD`: كلمة مرور مخزن المفاتيح.
- `ANDROID_KEY_ALIAS`: اسم المفتاح (`alias`).
- `ANDROID_KEY_PASSWORD`: كلمة مرور المفتاح.

> في حال عدم إضافة هذه الأسرار، سيبني سير العمل ملف `Release APK` غير موقّع (`unsigned`) للتجربة دون فشل.
