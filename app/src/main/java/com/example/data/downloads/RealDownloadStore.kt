package com.example.data.downloads

import android.content.Context
import android.net.Uri
import android.webkit.URLUtil
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.TimeUnit

enum class MediaDownloadCategory(val labelAr: String, val extension: String) {
    VIDEO("فيديو", "mp4"),
    AUDIO("صوتيات", "mp3"),
    IMAGE("صورة", "jpg"),
    APP_APK("تطبيق APK", "apk"),
    DOCUMENT("ملف ومستند", "bin")
}

data class MediaQualitySpec(
    val id: String,
    val title: String,
    val subtitle: String,
    val maxWidth: Int,
    val maxHeight: Int
)

enum class RealDownloadState {
    PENDING,
    RUNNING,
    PAUSED,
    COMPLETED,
    FAILED
}

data class RealDownloadRecord(
    val id: String = UUID.randomUUID().toString(),
    val fileName: String,
    val originalUrl: String,
    val category: MediaDownloadCategory,
    val quality: String,
    val downloadedBytes: Long = 0L,
    val totalBytes: Long = 0L,
    val state: RealDownloadState = RealDownloadState.PENDING,
    val statusText: String = "في قائمة الانتظار...",
    val errorDetail: String? = null,
    val downloadManagerId: Long = -1L,
    val localUri: String? = null,
    val localFilePath: String? = null,
    val timestamp: Long = System.currentTimeMillis()
) {
    val progressFraction: Float
        get() = when {
            state == RealDownloadState.COMPLETED -> 1f
            totalBytes > 0L -> (downloadedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f)
            else -> 0f
        }
}

object VideoQualityCatalog {
    val allVideoQualities = listOf(
        MediaQualitySpec("auto", "Auto (تلقائي)", "تكيف تلقائي ذكي", Int.MAX_VALUE, Int.MAX_VALUE),
        MediaQualitySpec("144p", "144p", "توفير فائق (256×144)", 256, 144),
        MediaQualitySpec("240p", "240p", "منخفضة (426×240)", 426, 240),
        MediaQualitySpec("360p", "360p", "اقتصادية (640×360)", 640, 360),
        MediaQualitySpec("480p", "480p SD", "قياسية (854×480)", 854, 480),
        MediaQualitySpec("720p", "720p HD", "عالية الوضوح", 1280, 720),
        MediaQualitySpec("1080p", "1080p FHD", "دقة كاملة", 1920, 1080),
        MediaQualitySpec("1440p", "1440p 2K", "QHD فائقة", 2560, 1440),
        MediaQualitySpec("2160p", "2160p 4K", "Ultra HD 4K", 3840, 2160),
        MediaQualitySpec("4320p", "4320p 8K", "8K FUHD", 7680, 4320),
        MediaQualitySpec("6480p", "6480p 12K", "12K فائقة جداً", 12288, 6480)
    )

    val audioQualities = listOf(
        MediaQualitySpec("320k", "320kbps MP3", "أعلى نقاء صوتي", 0, 0),
        MediaQualitySpec("192k", "192kbps MP3", "جودة متوازنة", 0, 0),
        MediaQualitySpec("128k", "128kbps M4A", "حجم خفيف", 0, 0)
    )

    val apkQualities = listOf(
        MediaQualitySpec("apk_orig", "الحزمة الأصلية APK", "ملف تثبيت مباشر", 0, 0)
    )

    val documentQualities = listOf(
        MediaQualitySpec("orig", "الملف الأصلي", "بدون ضغط", 0, 0)
    )
}

class RealDownloadStore(context: Context) {
    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences("real_media_downloads_prefs", Context.MODE_PRIVATE)
    private val downloadsRootDir: File by lazy {
        File(appContext.filesDir, "downloads").apply { mkdirs() }
    }
    private val httpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(25, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .followRedirects(true)
            .followSslRedirects(true)
            .build()
    }

    fun getInternalDownloadsDir(): File = downloadsRootDir.apply { mkdirs() }

    fun loadRecords(): List<RealDownloadRecord> {
        val raw = prefs.getString(KEY_RECORDS, "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val category = runCatching {
                        MediaDownloadCategory.valueOf(o.optString("category", MediaDownloadCategory.DOCUMENT.name))
                    }.getOrDefault(MediaDownloadCategory.DOCUMENT)
                    val state = runCatching {
                        RealDownloadState.valueOf(o.optString("state", RealDownloadState.PENDING.name))
                    }.getOrDefault(RealDownloadState.PENDING)
                    add(
                        RealDownloadRecord(
                            id = o.optString("id", UUID.randomUUID().toString()),
                            fileName = o.optString("fileName", "download"),
                            originalUrl = o.optString("originalUrl", ""),
                            category = category,
                            quality = o.optString("quality", "تلقائي"),
                            downloadedBytes = o.optLong("downloadedBytes", 0L),
                            totalBytes = o.optLong("totalBytes", 0L),
                            state = state,
                            statusText = o.optString("statusText", ""),
                            errorDetail = o.optString("errorDetail", "").ifBlank { null },
                            downloadManagerId = o.optLong("downloadManagerId", -1L),
                            localUri = o.optString("localUri", "").ifBlank { null },
                            localFilePath = o.optString("localFilePath", "").ifBlank { null },
                            timestamp = o.optLong("timestamp", System.currentTimeMillis())
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveRecords(records: List<RealDownloadRecord>) {
        val arr = JSONArray()
        records.take(100).forEach { r ->
            arr.put(
                JSONObject().apply {
                    put("id", r.id)
                    put("fileName", r.fileName)
                    put("originalUrl", r.originalUrl)
                    put("category", r.category.name)
                    put("quality", r.quality)
                    put("downloadedBytes", r.downloadedBytes)
                    put("totalBytes", r.totalBytes)
                    put("state", r.state.name)
                    put("statusText", r.statusText)
                    put("errorDetail", r.errorDetail ?: "")
                    put("downloadManagerId", r.downloadManagerId)
                    put("localUri", r.localUri ?: "")
                    put("localFilePath", r.localFilePath ?: "")
                    put("timestamp", r.timestamp)
                }
            )
        }
        prefs.edit().putString(KEY_RECORDS, arr.toString()).apply()
    }

    /**
     * Starts an automatic in-app download strictly stored inside appContext.filesDir/downloads.
     * Automatically detects file type and quality without leaving the app.
     */
    fun startRealDownload(
        url: String,
        category: MediaDownloadCategory? = null,
        qualityLabel: String? = null
    ): Result<RealDownloadRecord> {
        val cleanUrl = url.trim()
        if (!cleanUrl.startsWith("http://", ignoreCase = true) &&
            !cleanUrl.startsWith("https://", ignoreCase = true)
        ) {
            return Result.failure(IllegalArgumentException("يرجى إدخال رابط مباشر صالح يبدأ بـ http:// أو https://"))
        }

        val resolvedCategory = category ?: detectCategory(cleanUrl)
        val resolvedQuality = qualityLabel ?: detectAutoQualityLabel(resolvedCategory, cleanUrl)
        val guessed = URLUtil.guessFileName(cleanUrl, null, null)
            .takeIf { it.isNotBlank() && it != "downloadfile.bin" }
            ?: "arna_${resolvedCategory.name.lowercase()}_${System.currentTimeMillis() % 100000}.${resolvedCategory.extension}"
        val fileName = sanitizeFileName(if (guessed.contains('.')) guessed else "$guessed.${resolvedCategory.extension}")

        val record = RealDownloadRecord(
            fileName = fileName,
            originalUrl = cleanUrl,
            category = resolvedCategory,
            quality = resolvedQuality,
            state = RealDownloadState.RUNNING,
            statusText = "جاري التنزيل داخل التطبيق...",
            downloadManagerId = -1L
        )
        val updated = listOf(record) + loadRecords()
        saveRecords(updated)
        return Result.success(record)
    }

    suspend fun streamDirectHttpDownload(
        recordId: String,
        url: String,
        fileName: String,
        onProgress: (downloaded: Long, total: Long) -> Unit
    ): RealDownloadRecord = withContext(Dispatchers.IO) {
        val current = loadRecords().firstOrNull { it.id == recordId }
            ?: return@withContext RealDownloadRecord(
                id = recordId,
                fileName = fileName,
                originalUrl = url,
                category = MediaDownloadCategory.DOCUMENT,
                quality = "تلقائي",
                state = RealDownloadState.FAILED,
                statusText = "تعذر العثور على المهمة"
            )

        downloadsRootDir.mkdirs()
        var outFile = uniqueTargetFile(downloadsRootDir, fileName)

        try {
            val req = Request.Builder()
                .url(url)
                .header("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36")
                .build()

            httpClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    val failed = current.copy(
                        state = RealDownloadState.FAILED,
                        statusText = "فشل من الخادم (HTTP ${resp.code})",
                        errorDetail = "HTTP ${resp.code}"
                    )
                    updateRecordInPrefs(failed)
                    return@withContext failed
                }

                val mimeType = resp.header("Content-Type")?.substringBefore(';')?.trim()
                val disposition = resp.header("Content-Disposition")
                val serverGuessed = URLUtil.guessFileName(url, disposition, mimeType)
                val autoCategory = detectCategory(url, mimeType, serverGuessed)
                val resolvedName = sanitizeFileName(
                    if (serverGuessed.isNotBlank() && serverGuessed != "downloadfile.bin") {
                        if (serverGuessed.contains('.')) serverGuessed else "$serverGuessed.${autoCategory.extension}"
                    } else {
                        val base = fileName.substringBeforeLast('.')
                        "$base.${autoCategory.extension}"
                    }
                )
                outFile = uniqueTargetFile(downloadsRootDir, resolvedName)
                val autoQuality = detectAutoQualityLabel(autoCategory, url)

                val body = resp.body ?: throw IllegalStateException("الاستجابة فارغة")
                val total = body.contentLength().coerceAtLeast(0L)
                var downloaded = 0L
                var lastEmit = 0L

                val initialRunning = current.copy(
                    fileName = outFile.name,
                    category = autoCategory,
                    quality = autoQuality,
                    totalBytes = total,
                    state = RealDownloadState.RUNNING,
                    statusText = "جاري التنزيل داخل التطبيق..."
                )
                updateRecordInPrefs(initialRunning)

                body.byteStream().use { input ->
                    FileOutputStream(outFile).use { output ->
                        val buffer = ByteArray(16 * 1024)
                        while (true) {
                            val read = input.read(buffer)
                            if (read == -1) break
                            output.write(buffer, 0, read)
                            downloaded += read
                            val now = System.currentTimeMillis()
                            if (now - lastEmit > 250L) {
                                lastEmit = now
                                onProgress(downloaded, total)
                            }
                        }
                        output.flush()
                    }
                }

                val finalSize = outFile.length()
                val completed = initialRunning.copy(
                    downloadedBytes = finalSize,
                    totalBytes = if (total > 0L) total else finalSize,
                    state = RealDownloadState.COMPLETED,
                    statusText = "محفوظ داخل التطبيق ✓",
                    localFilePath = outFile.absolutePath,
                    localUri = Uri.fromFile(outFile).toString()
                )
                updateRecordInPrefs(completed)
                completed
            }
        } catch (e: Exception) {
            runCatching { outFile.delete() }
            val failed = current.copy(
                state = RealDownloadState.FAILED,
                statusText = "فشل التنزيل: ${e.localizedMessage ?: "خطأ اتصال"}",
                errorDetail = e.localizedMessage
            )
            updateRecordInPrefs(failed)
            failed
        }
    }

    fun removeRecord(record: RealDownloadRecord): List<RealDownloadRecord> {
        record.localFilePath?.let { path -> runCatching { File(path).delete() } }
        val next = loadRecords().filterNot { it.id == record.id }
        saveRecords(next)
        return next
    }

    private fun updateRecordInPrefs(record: RealDownloadRecord) {
        val next = loadRecords().map { if (it.id == record.id) record else it }
        saveRecords(next)
    }

    companion object {
        private const val KEY_RECORDS = "real_downloads_v1"

        fun detectCategory(
            url: String,
            contentType: String? = null,
            fileName: String? = null
        ): MediaDownloadCategory {
            val mime = contentType?.lowercase()?.trim().orEmpty()
            val candidate = "${url.substringBefore('?').lowercase()} ${fileName?.lowercase().orEmpty()}"

            return when {
                mime.startsWith("video/") ||
                    candidate.contains(".mp4") || candidate.contains(".mkv") ||
                    candidate.contains(".webm") || candidate.contains(".mov") ||
                    candidate.contains(".avi") || candidate.contains(".m3u8") -> MediaDownloadCategory.VIDEO

                mime.startsWith("audio/") ||
                    candidate.contains(".mp3") || candidate.contains(".m4a") ||
                    candidate.contains(".wav") || candidate.contains(".aac") ||
                    candidate.contains(".ogg") || candidate.contains(".flac") -> MediaDownloadCategory.AUDIO

                mime.startsWith("image/") ||
                    candidate.contains(".jpg") || candidate.contains(".jpeg") ||
                    candidate.contains(".png") || candidate.contains(".webp") ||
                    candidate.contains(".gif") -> MediaDownloadCategory.IMAGE

                mime == "application/vnd.android.package-archive" ||
                    candidate.contains(".apk") || candidate.contains(".xapk") -> MediaDownloadCategory.APP_APK

                else -> MediaDownloadCategory.DOCUMENT
            }
        }

        fun detectAutoQualityLabel(category: MediaDownloadCategory, url: String): String {
            val lower = url.lowercase()
            return when (category) {
                MediaDownloadCategory.VIDEO -> when {
                    lower.contains("6480") || lower.contains("12k") -> "12K تلقائي"
                    lower.contains("4320") || lower.contains("8k") -> "8K تلقائي"
                    lower.contains("2160") || lower.contains("4k") -> "4K تلقائي"
                    lower.contains("1440") || lower.contains("2k") -> "2K تلقائي"
                    lower.contains("1080") -> "1080p FHD تلقائي"
                    lower.contains("720") -> "720p HD تلقائي"
                    lower.contains("480") -> "480p تلقائي"
                    lower.contains("360") -> "360p تلقائي"
                    else -> "أعلى جودة تلقائياً"
                }
                MediaDownloadCategory.AUDIO -> when {
                    lower.contains("320") -> "320kbps تلقائي"
                    lower.contains("192") -> "192kbps تلقائي"
                    else -> "نقاء صوتي تلقائي"
                }
                MediaDownloadCategory.IMAGE -> "الدقة الأصلية"
                MediaDownloadCategory.APP_APK -> "الحزمة الأصلية"
                MediaDownloadCategory.DOCUMENT -> "الملف الأصلي"
            }
        }

        private fun sanitizeFileName(raw: String): String {
            return raw.replace(Regex("[^a-zA-Z0-9._\\-\\u0600-\\u06FF]"), "_").take(90)
                .ifBlank { "file_${System.currentTimeMillis()}" }
        }

        private fun uniqueTargetFile(dir: File, desiredName: String): File {
            val base = desiredName.substringBeforeLast('.', desiredName)
            val ext = desiredName.substringAfterLast('.', "")
            var candidate = File(dir, desiredName)
            var index = 1
            while (candidate.exists()) {
                val nextName = if (ext.isNotBlank()) "${base}_$index.$ext" else "${base}_$index"
                candidate = File(dir, nextName)
                index++
            }
            return candidate
        }
    }
}
