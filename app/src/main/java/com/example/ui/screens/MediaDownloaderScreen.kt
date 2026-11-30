package com.example.ui.screens

import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import android.text.format.Formatter
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FileDownload
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.InsertDriveFile
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.audio.AudioPlaybackManager
import com.example.data.downloads.MediaDownloadCategory
import com.example.data.downloads.RealDownloadRecord
import com.example.data.downloads.RealDownloadState
import com.example.data.downloads.RealDownloadStore
import com.example.data.local.VaultMediaStore
import com.example.data.local.VaultMediaType
import com.example.ui.AppScreen
import com.example.ui.MainViewModel
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.PrimaryCyan
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.util.NumeralFormatter
import kotlinx.coroutines.launch
import java.io.File

private fun categoryIcon(cat: MediaDownloadCategory): ImageVector = when (cat) {
    MediaDownloadCategory.VIDEO -> Icons.Default.Videocam
    MediaDownloadCategory.AUDIO -> Icons.Default.MusicNote
    MediaDownloadCategory.IMAGE -> Icons.Default.Image
    MediaDownloadCategory.APP_APK -> Icons.Default.Android
    MediaDownloadCategory.DOCUMENT -> Icons.Default.InsertDriveFile
}

private fun categoryColor(cat: MediaDownloadCategory): Color = when (cat) {
    MediaDownloadCategory.VIDEO -> Color(0xFFEF4444)
    MediaDownloadCategory.AUDIO -> Color(0xFF10B981)
    MediaDownloadCategory.IMAGE -> Color(0xFFA855F7)
    MediaDownloadCategory.APP_APK -> Color(0xFF3B82F6)
    MediaDownloadCategory.DOCUMENT -> Color(0xFFF59E0B)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MediaDownloaderScreen(viewModel: MainViewModel) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val useArabicNumerals by viewModel.useArabicNumerals.collectAsState()
    val downloadStore = remember { RealDownloadStore(context) }
    val vaultStore = remember { VaultMediaStore(context) }

    val isAudioPlaying by AudioPlaybackManager.isPlaying.collectAsState()
    val playingTrackTitle by AudioPlaybackManager.currentTrackTitle.collectAsState()

    BackHandler {
        viewModel.navigateBack()
    }

    var inputUrl by remember { mutableStateOf("") }
    var records by remember { mutableStateOf(downloadStore.loadRecords()) }
    var previewImageRecord by remember { mutableStateOf<RealDownloadRecord?>(null) }
    var previewFileRecord by remember { mutableStateOf<RealDownloadRecord?>(null) }

    Scaffold(
        containerColor = DarkBackground,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "مركز التنزيلات الداخلي",
                            fontWeight = FontWeight.Bold,
                            fontSize = 17.sp,
                            color = TextPrimary
                        )
                        Text(
                            text = "تنزيل وحفظ الملفات داخل التطبيق بكشف تلقائي للنوع والجودة",
                            fontSize = 11.sp,
                            color = TextSecondary
                        )
                    }
                },
                navigationIcon = {
                    IconButton(onClick = { viewModel.navigateBack() }) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "رجوع",
                            tint = Color.White
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Color(0xFF1A1C26))
            )
        }
    ) { innerPadding ->
        LazyColumn(
            contentPadding = PaddingValues(
                start = 16.dp,
                end = 16.dp,
                top = innerPadding.calculateTopPadding() + 16.dp,
                bottom = innerPadding.calculateBottomPadding() + 24.dp
            ),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            modifier = Modifier.fillMaxSize()
        ) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF1E202B)),
                    shape = RoundedCornerShape(18.dp),
                    border = BorderStroke(1.dp, Color(0xFF334155))
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.Download, contentDescription = null, tint = PrimaryCyan, modifier = Modifier.size(22.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("أدخل الرابط للتنزيل داخل التطبيق:", fontWeight = FontWeight.Bold, color = TextPrimary, fontSize = 14.sp)
                        }

                        OutlinedTextField(
                            value = inputUrl,
                            onValueChange = { inputUrl = it },
                            placeholder = { Text("https://example.com/media.mp4", fontSize = 12.sp) },
                            singleLine = true,
                            trailingIcon = {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    if (inputUrl.isNotEmpty()) {
                                        IconButton(onClick = { inputUrl = "" }) {
                                            Icon(Icons.Default.Clear, contentDescription = "مسح", tint = TextSecondary)
                                        }
                                    }
                                    IconButton(onClick = {
                                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                        val pasted = clipboard?.primaryClip?.takeIf { it.itemCount > 0 }
                                            ?.getItemAt(0)?.text?.toString().orEmpty()
                                        if (pasted.isNotBlank()) inputUrl = pasted
                                    }) {
                                        Icon(Icons.Default.ContentPaste, contentDescription = "لصق من الحافظة", tint = PrimaryCyan)
                                    }
                                }
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("downloader_url_input"),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = PrimaryCyan,
                                unfocusedBorderColor = Color(0xFF334155),
                                focusedTextColor = TextPrimary,
                                unfocusedTextColor = TextPrimary
                            )
                        )

                        Surface(
                            color = Color(0xFF131826),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, PrimaryCyan.copy(alpha = 0.25f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = PrimaryCyan, modifier = Modifier.size(16.dp))
                                Text(
                                    text = "يتم التعرف أوتوماتيكياً على نوع الملف وأعلى جودة متاحة وحفظه داخل التطبيق دون مغادرته.",
                                    fontSize = 11.sp,
                                    color = TextSecondary,
                                    lineHeight = 16.sp
                                )
                            }
                        }

                        Button(
                            onClick = {
                                val startResult = downloadStore.startRealDownload(url = inputUrl)
                                startResult
                                    .onSuccess { newRecord ->
                                        records = downloadStore.loadRecords()
                                        inputUrl = ""
                                        viewModel.showToast("بدأ التنزيل داخل التطبيق: ${newRecord.fileName}")
                                        scope.launch {
                                            downloadStore.streamDirectHttpDownload(
                                                recordId = newRecord.id,
                                                url = newRecord.originalUrl,
                                                fileName = newRecord.fileName
                                            ) { downloaded, total ->
                                                records = records.map { r ->
                                                    if (r.id == newRecord.id) {
                                                        val pct = if (total > 0L) "${((downloaded * 100) / total).coerceIn(0, 100)}%" else ""
                                                        r.copy(
                                                            downloadedBytes = downloaded,
                                                            totalBytes = total,
                                                            statusText = "جاري التنزيل داخل التطبيق $pct"
                                                        )
                                                    } else r
                                                }
                                            }
                                            records = downloadStore.loadRecords()
                                        }
                                    }
                                    .onFailure { err ->
                                        viewModel.showToast(err.message ?: "رابط غير صالح")
                                    }
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("downloader_start_button"),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB))
                        ) {
                            Icon(imageVector = Icons.Default.FileDownload, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("تنزيل داخل التطبيق (تلقائي)", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                    }
                }
            }

            item {
                Text(
                    text = "الملفات المحفوظة داخل التطبيق (${NumeralFormatter.formatNumber(records.size, useArabicNumerals)}):",
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    color = TextPrimary
                )
            }

            if (records.isEmpty()) {
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF1A1C26)),
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, Color(0xFF262938)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Default.FileDownload, contentDescription = null, tint = PrimaryCyan, modifier = Modifier.size(34.dp))
                            Text("لا توجد تنزيلات بعد", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text(
                                text = "ألصق أي رابط مباشر أعلاه ليتم فحصه وتنزيله وحفظه داخل التطبيق أوتوماتيكياً.",
                                color = TextSecondary,
                                fontSize = 12.sp,
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }
            } else {
                items(records, key = { it.id }) { item ->
                    val isCurrentAudioPlaying = isAudioPlaying && playingTrackTitle == item.fileName
                    RealDownloadRecordCard(
                        context = context,
                        item = item,
                        useArabicNumerals = useArabicNumerals,
                        isAudioPlaying = isCurrentAudioPlaying,
                        onOpenInApp = {
                            when (item.category) {
                                MediaDownloadCategory.VIDEO -> {
                                    val playableUri = item.localUri ?: item.originalUrl
                                    viewModel.navigateTo(AppScreen.VideoPlayer(playableUri, item.fileName))
                                }
                                MediaDownloadCategory.AUDIO -> {
                                    if (isCurrentAudioPlaying) {
                                        AudioPlaybackManager.stop()
                                    } else {
                                        val uri = item.localFilePath?.let { Uri.fromFile(File(it)) }
                                            ?: item.localUri?.let { Uri.parse(it) }
                                        if (uri != null) {
                                            AudioPlaybackManager.playCustomAudioUri(context, uri, item.fileName)
                                        }
                                    }
                                }
                                MediaDownloadCategory.IMAGE -> {
                                    previewImageRecord = item
                                }
                                MediaDownloadCategory.APP_APK, MediaDownloadCategory.DOCUMENT -> {
                                    previewFileRecord = item
                                }
                            }
                        },
                        onMoveToVault = {
                            val file = item.localFilePath?.let { File(it) }
                            if (file != null && file.exists()) {
                                val vaultType = when (item.category) {
                                    MediaDownloadCategory.VIDEO -> VaultMediaType.VIDEO
                                    MediaDownloadCategory.IMAGE -> VaultMediaType.PHOTO
                                    else -> VaultMediaType.FILE
                                }
                                scope.launch {
                                    vaultStore.importExistingFile(file, item.fileName, vaultType)
                                        .onSuccess {
                                            viewModel.showToast("تم نسخ الملف إلى الخزانة السرية 🔒")
                                        }
                                        .onFailure {
                                            viewModel.showToast("تعذر النقل إلى الخزانة")
                                        }
                                }
                            } else {
                                viewModel.showToast("الملف غير مكتمل محلياً بعد")
                            }
                        },
                        onDelete = {
                            if (isCurrentAudioPlaying) AudioPlaybackManager.stop()
                            records = downloadStore.removeRecord(item)
                        }
                    )
                }
            }
        }
    }

    // In-App Image Viewer Dialog (No external navigation)
    if (previewImageRecord != null) {
        val imgItem = previewImageRecord!!
        val imgModel = imgItem.localFilePath?.let { File(it) } ?: imgItem.localUri
        AlertDialog(
            onDismissRequest = { previewImageRecord = null },
            containerColor = DarkSurface,
            title = { Text(imgItem.fileName, fontWeight = FontWeight.Bold, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            text = {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(300.dp)
                        .clip(RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    AsyncImage(
                        model = imgModel,
                        contentDescription = imgItem.fileName,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.fillMaxSize()
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = { previewImageRecord = null }) {
                    Text("إغلاق", color = PrimaryCyan, fontWeight = FontWeight.Bold)
                }
            }
        )
    }

    // In-App Document / File Viewer Dialog (No external navigation)
    if (previewFileRecord != null) {
        val docItem = previewFileRecord!!
        val fileObj = docItem.localFilePath?.let { File(it) }
        val textPreview = remember(docItem.id) {
            runCatching {
                if (fileObj != null && fileObj.exists()) {
                    val lower = fileObj.name.lowercase()
                    val isReadableText = lower.endsWith(".txt") || lower.endsWith(".json") ||
                        lower.endsWith(".html") || lower.endsWith(".htm") ||
                        lower.endsWith(".xml") || lower.endsWith(".csv") || lower.endsWith(".md")
                    if (isReadableText) {
                        fileObj.readText().take(4000)
                    } else null
                } else null
            }.getOrNull()
        }

        AlertDialog(
            onDismissRequest = { previewFileRecord = null },
            containerColor = DarkSurface,
            title = { Text(docItem.fileName, fontWeight = FontWeight.Bold, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 320.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "النوع: ${docItem.category.labelAr} • الحجم: ${Formatter.formatShortFileSize(context, docItem.downloadedBytes)}",
                        color = PrimaryCyan,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "محفوظ داخل الخزن الداخلي الآمن للتطبيق.",
                        color = TextSecondary,
                        fontSize = 11.sp
                    )
                    if (!textPreview.isNullOrBlank()) {
                        Surface(
                            color = Color(0xFF0E121D),
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, Color(0xFF283148)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = textPreview,
                                color = TextPrimary,
                                fontSize = 11.sp,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { previewFileRecord = null }) {
                    Text("إغلاق", color = PrimaryCyan, fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

@Composable
private fun RealDownloadRecordCard(
    context: Context,
    item: RealDownloadRecord,
    useArabicNumerals: Boolean,
    isAudioPlaying: Boolean,
    onOpenInApp: () -> Unit,
    onMoveToVault: () -> Unit,
    onDelete: () -> Unit
) {
    val c = categoryColor(item.category)
    val stateColor = when (item.state) {
        RealDownloadState.COMPLETED -> Color(0xFF10B981)
        RealDownloadState.FAILED -> Color(0xFFEF4444)
        else -> Color(0xFF38BDF8)
    }
    val sizeInfo = buildString {
        if (item.downloadedBytes > 0L) {
            append(Formatter.formatShortFileSize(context, item.downloadedBytes))
            if (item.totalBytes > 0L) {
                append(" / ")
                append(Formatter.formatShortFileSize(context, item.totalBytes))
            }
        } else if (item.totalBytes > 0L) {
            append(Formatter.formatShortFileSize(context, item.totalBytes))
        }
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = Color(0xFF1A1C26)),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, Color(0xFF262938)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Surface(
                    shape = CircleShape,
                    color = c.copy(alpha = 0.2f),
                    modifier = Modifier.size(42.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(categoryIcon(item.category), contentDescription = null, tint = c, modifier = Modifier.size(22.dp))
                    }
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = item.fileName,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = listOfNotNull(
                            item.category.labelAr,
                            item.quality,
                            sizeInfo.takeIf { it.isNotBlank() }?.let { NumeralFormatter.format(it, useArabicNumerals) },
                            item.statusText
                        ).joinToString(" • "),
                        fontSize = 11.sp,
                        color = stateColor
                    )
                }
            }

            if (item.state == RealDownloadState.RUNNING || item.state == RealDownloadState.PENDING) {
                Spacer(modifier = Modifier.height(8.dp))
                if (item.totalBytes > 0L) {
                    LinearProgressIndicator(
                        progress = { item.progressFraction },
                        color = PrimaryCyan,
                        trackColor = Color(0xFF2A3142),
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    LinearProgressIndicator(
                        color = PrimaryCyan,
                        trackColor = Color(0xFF2A3142),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                if (item.state == RealDownloadState.COMPLETED || item.category == MediaDownloadCategory.VIDEO) {
                    val actionLabel = when (item.category) {
                        MediaDownloadCategory.VIDEO -> "تشغيل في المشغل"
                        MediaDownloadCategory.AUDIO -> if (isAudioPlaying) "إيقاف الصوت" else "تشغيل داخل التطبيق"
                        MediaDownloadCategory.IMAGE -> "معاينة الصورة"
                        else -> "عرض داخل التطبيق"
                    }
                    val actionIcon = when (item.category) {
                        MediaDownloadCategory.VIDEO -> Icons.Default.PlayArrow
                        MediaDownloadCategory.AUDIO -> if (isAudioPlaying) Icons.Default.Stop else Icons.Default.PlayArrow
                        else -> Icons.Default.Visibility
                    }
                    Button(
                        onClick = onOpenInApp,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = c.copy(alpha = 0.2f)),
                        border = BorderStroke(1.dp, c.copy(alpha = 0.5f))
                    ) {
                        Icon(actionIcon, contentDescription = null, tint = c, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(actionLabel, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                } else {
                    Spacer(modifier = Modifier.weight(1f))
                }

                if (item.state == RealDownloadState.COMPLETED) {
                    IconButton(onClick = onMoveToVault) {
                        Icon(Icons.Default.Lock, contentDescription = "حفظ في الخزانة", tint = Color(0xFFF43F5E), modifier = Modifier.size(20.dp))
                    }
                }

                IconButton(onClick = onDelete) {
                    Icon(Icons.Default.Delete, contentDescription = "حذف", tint = Color(0xFFEF4444).copy(alpha = 0.8f), modifier = Modifier.size(20.dp))
                }
            }
        }
    }
}
