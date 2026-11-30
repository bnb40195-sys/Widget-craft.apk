package com.example.data.local

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

enum class VaultMediaType(val labelAr: String, val folderName: String) {
    FILE("ملف", "files"),
    PHOTO("صورة", "photos"),
    VIDEO("فيديو", "videos")
}

data class VaultMediaItem(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val type: VaultMediaType,
    val mimeType: String,
    val localPath: String,
    val sizeBytes: Long,
    val addedAt: Long = System.currentTimeMillis()
)

class VaultMediaStore(context: Context) {
    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences("vault_media_items_prefs", Context.MODE_PRIVATE)

    fun loadItems(): List<VaultMediaItem> {
        val raw = prefs.getString(KEY_ITEMS, "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val type = runCatching {
                        VaultMediaType.valueOf(o.optString("type", VaultMediaType.FILE.name))
                    }.getOrDefault(VaultMediaType.FILE)
                    val path = o.optString("localPath", "")
                    if (path.isNotBlank()) {
                        add(
                            VaultMediaItem(
                                id = o.optString("id", UUID.randomUUID().toString()),
                                title = o.optString("title", "ملف محمي"),
                                type = type,
                                mimeType = o.optString("mimeType", "*/*"),
                                localPath = path,
                                sizeBytes = o.optLong("sizeBytes", 0L),
                                addedAt = o.optLong("addedAt", System.currentTimeMillis())
                            )
                        )
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveItems(items: List<VaultMediaItem>) {
        val arr = JSONArray()
        items.forEach { item ->
            arr.put(
                JSONObject().apply {
                    put("id", item.id)
                    put("title", item.title)
                    put("type", item.type.name)
                    put("mimeType", item.mimeType)
                    put("localPath", item.localPath)
                    put("sizeBytes", item.sizeBytes)
                    put("addedAt", item.addedAt)
                }
            )
        }
        prefs.edit().putString(KEY_ITEMS, arr.toString()).apply()
    }

    suspend fun importFromUri(uri: Uri, type: VaultMediaType): Result<VaultMediaItem> = withContext(Dispatchers.IO) {
        try {
            val resolver = appContext.contentResolver
            val mime = resolver.getType(uri) ?: when (type) {
                VaultMediaType.PHOTO -> "image/*"
                VaultMediaType.VIDEO -> "video/*"
                VaultMediaType.FILE -> "application/octet-stream"
            }
            val displayName = queryDisplayName(uri) ?: "${type.folderName}_${System.currentTimeMillis()}"
            val sanitized = displayName.replace(Regex("[^a-zA-Z0-9._\\-\\u0600-\\u06FF]"), "_").take(80)
            val dir = File(File(appContext.filesDir, "vault"), type.folderName).apply { mkdirs() }
            val outFile = File(dir, "${System.currentTimeMillis()}_$sanitized")

            resolver.openInputStream(uri)?.use { input ->
                FileOutputStream(outFile).use { output ->
                    input.copyTo(output, 16 * 1024)
                    output.flush()
                }
            } ?: return@withContext Result.failure(IllegalStateException("تعذر قراءة الملف المحدد"))

            val item = VaultMediaItem(
                title = displayName,
                type = type,
                mimeType = mime,
                localPath = outFile.absolutePath,
                sizeBytes = outFile.length()
            )
            val updated = listOf(item) + loadItems()
            saveItems(updated)
            Result.success(item)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun importExistingFile(sourceFile: File, title: String, type: VaultMediaType, mimeType: String = "*/*"): Result<VaultMediaItem> =
        withContext(Dispatchers.IO) {
            try {
                if (!sourceFile.exists()) {
                    return@withContext Result.failure(IllegalStateException("الملف غير موجود"))
                }
                val dir = File(File(appContext.filesDir, "vault"), type.folderName).apply { mkdirs() }
                val sanitized = sourceFile.name.replace(Regex("[^a-zA-Z0-9._\\-\\u0600-\\u06FF]"), "_").take(80)
                val dest = File(dir, "${System.currentTimeMillis()}_$sanitized")
                sourceFile.inputStream().use { input ->
                    FileOutputStream(dest).use { output ->
                        input.copyTo(output, 16 * 1024)
                        output.flush()
                    }
                }
                val item = VaultMediaItem(
                    title = title,
                    type = type,
                    mimeType = mimeType,
                    localPath = dest.absolutePath,
                    sizeBytes = dest.length()
                )
                val updated = listOf(item) + loadItems()
                saveItems(updated)
                Result.success(item)
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    fun deleteItem(item: VaultMediaItem): List<VaultMediaItem> {
        runCatching { File(item.localPath).delete() }
        val updated = loadItems().filterNot { it.id == item.id }
        saveItems(updated)
        return updated
    }

    private fun queryDisplayName(uri: Uri): String? {
        runCatching {
            appContext.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) return c.getString(idx)
                }
            }
        }
        return uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.isNotBlank() }
    }

    companion object {
        private const val KEY_ITEMS = "vault_media_items_v1"
    }
}
