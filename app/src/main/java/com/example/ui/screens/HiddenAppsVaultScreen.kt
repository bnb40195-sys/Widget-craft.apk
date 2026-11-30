package com.example.ui.screens

import android.net.Uri
import android.text.format.Formatter
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.Backspace
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.InsertDriveFile
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.PlayArrow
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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.data.local.VaultMediaItem
import com.example.data.local.VaultMediaStore
import com.example.data.local.VaultMediaType
import com.example.ui.AppScreen
import com.example.ui.MainViewModel
import com.example.ui.components.OfflineStatusBadge
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkBorder
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.DarkSurfaceVariant
import com.example.ui.theme.PrimaryCyan
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.launch
import java.io.File

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HiddenAppsVaultScreen(
    viewModel: MainViewModel,
    modifier: Modifier = Modifier
) {
    BackHandler {
        viewModel.navigateBack()
    }

    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val vaultMediaStore = remember(context) { VaultMediaStore(context) }

    val vaultPin by viewModel.vaultPin.collectAsState()
    val shortcuts by viewModel.shortcuts.collectAsState()
    val hiddenShortcuts = shortcuts.filter { it.isHidden }
    val visibleShortcuts = shortcuts.filter { !it.isHidden }

    var vaultMediaItems by remember { mutableStateOf(vaultMediaStore.loadItems()) }
    var selectedTabIndex by remember { mutableIntStateOf(0) } // 0=Apps, 1=Files, 2=Photos, 3=Videos

    var enteredPin by remember { mutableStateOf("") }
    var isUnlocked by remember { mutableStateOf(false) }
    var showChangePinDialog by remember { mutableStateOf(false) }
    var showAddAppDialog by remember { mutableStateOf(false) }
    var previewPhotoItem by remember { mutableStateOf<VaultMediaItem?>(null) }
    var previewFileItem by remember { mutableStateOf<Pair<VaultMediaItem, String>?>(null) }
    var pinError by remember { mutableStateOf(false) }

    // Zero-permission Pickers for Photos, Videos, and Files
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val res = vaultMediaStore.importFromUri(uri, VaultMediaType.PHOTO)
                res.onSuccess {
                    vaultMediaItems = vaultMediaStore.loadItems()
                    viewModel.showToast("تمت إضافة الصورة للخزنة 🔒")
                }.onFailure {
                    viewModel.showToast("تعذر استيراد الصورة للخزنة")
                }
            }
        }
    }

    val videoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val res = vaultMediaStore.importFromUri(uri, VaultMediaType.VIDEO)
                res.onSuccess {
                    vaultMediaItems = vaultMediaStore.loadItems()
                    viewModel.showToast("تمت إضافة الفيديو للخزنة 🔒")
                }.onFailure {
                    viewModel.showToast("تعذر استيراد الفيديو للخزنة")
                }
            }
        }
    }

    val filePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val res = vaultMediaStore.importFromUri(uri, VaultMediaType.FILE)
                res.onSuccess {
                    vaultMediaItems = vaultMediaStore.loadItems()
                    viewModel.showToast("تمت إضافة الملف للخزنة 🔒")
                }.onFailure {
                    viewModel.showToast("تعذر استيراد الملف للخزنة")
                }
            }
        }
    }

    fun openVaultItemInApp(item: VaultMediaItem) {
        val file = File(item.localPath)
        if (!file.exists()) {
            viewModel.showToast("الملف غير موجود داخل التخزين المحمي")
            return
        }
        when (item.type) {
            VaultMediaType.VIDEO -> {
                viewModel.navigateTo(
                    AppScreen.VideoPlayer(
                        videoUri = Uri.fromFile(file).toString(),
                        videoTitle = item.title
                    )
                )
            }
            VaultMediaType.PHOTO -> {
                previewPhotoItem = item
            }
            VaultMediaType.FILE -> {
                val isTextLike = item.mimeType.startsWith("text/") ||
                    item.title.endsWith(".txt", true) ||
                    item.title.endsWith(".json", true) ||
                    item.title.endsWith(".html", true) ||
                    item.title.endsWith(".xml", true) ||
                    item.title.endsWith(".csv", true)
                val previewText = if (isTextLike) {
                    runCatching { file.readText().take(8000) }.getOrElse { "تعذر قراءة محتوى الملف" }
                } else {
                    "الاسم: ${item.title}\nالنوع: ${item.mimeType}\nالحجم: ${Formatter.formatShortFileSize(context, item.sizeBytes)}\nمحفوظ بأمان داخل الخزنة السرية."
                }
                previewFileItem = item to previewText
            }
        }
    }

    val vaultPhotos = vaultMediaItems.filter { it.type == VaultMediaType.PHOTO }
    val vaultVideos = vaultMediaItems.filter { it.type == VaultMediaType.VIDEO }
    val vaultFiles = vaultMediaItems.filter { it.type == VaultMediaType.FILE }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = DarkBackground,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "الخزنة السرية",
                            fontWeight = FontWeight.Bold,
                            fontSize = 17.sp,
                            color = TextPrimary
                        )
                        Text(
                            text = if (isUnlocked) "تطبيقات، ملفات، صور وفيديوهات محمية" else "الخزنة مغلقة برمز PIN",
                            fontSize = 11.sp,
                            color = if (isUnlocked) Color(0xFF10B981) else Color(0xFFF43F5E)
                        )
                    }
                },
                navigationIcon = {
                    IconButton(
                        onClick = { viewModel.navigateBack() },
                        modifier = Modifier.testTag("btn_back_vault")
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "رجوع", tint = TextPrimary)
                    }
                },
                actions = {
                    if (isUnlocked) {
                        IconButton(onClick = { showChangePinDialog = true }) {
                            Icon(Icons.Default.Key, contentDescription = "تغيير رمز PIN", tint = PrimaryCyan)
                        }
                        IconButton(onClick = {
                            isUnlocked = false
                            enteredPin = ""
                        }) {
                            Icon(Icons.Default.Lock, contentDescription = "قفل الخزنة", tint = Color(0xFFF43F5E))
                        }
                    } else {
                        OfflineStatusBadge(modifier = Modifier.padding(end = 12.dp))
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = DarkBackground)
            )
        }
    ) { innerPadding ->
        if (!isUnlocked) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Surface(
                    shape = CircleShape,
                    color = Color(0xFFF43F5E).copy(alpha = 0.15f),
                    border = BorderStroke(2.dp, Color(0xFFF43F5E)),
                    modifier = Modifier.size(70.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.Lock,
                            contentDescription = null,
                            tint = Color(0xFFF43F5E),
                            modifier = Modifier.size(36.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Text(
                    text = "أدخل رمز PIN السري للخزنة",
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = TextPrimary
                )

                Text(
                    text = "الرمز الافتراضي هو 1234",
                    fontSize = 12.sp,
                    color = TextSecondary
                )

                Spacer(modifier = Modifier.height(20.dp))

                Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    for (i in 0 until 4) {
                        val isFilled = enteredPin.length > i
                        Surface(
                            shape = CircleShape,
                            color = if (isFilled) PrimaryCyan else DarkSurfaceVariant,
                            border = BorderStroke(1.dp, if (pinError) Color(0xFFEF4444) else DarkBorder),
                            modifier = Modifier.size(16.dp)
                        ) {}
                    }
                }

                if (pinError) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "الرمز غير صحيح، حاول مرة أخرى",
                        color = Color(0xFFEF4444),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                Spacer(modifier = Modifier.height(30.dp))

                val numRows = listOf(
                    listOf("1", "2", "3"),
                    listOf("4", "5", "6"),
                    listOf("7", "8", "9"),
                    listOf("C", "0", "DEL")
                )

                Column(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.width(260.dp)
                ) {
                    numRows.forEach { row ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            row.forEach { key ->
                                Surface(
                                    color = DarkSurface,
                                    shape = CircleShape,
                                    border = BorderStroke(1.dp, DarkBorder),
                                    modifier = Modifier
                                        .size(64.dp)
                                        .clickable {
                                            when (key) {
                                                "C" -> {
                                                    enteredPin = ""
                                                    pinError = false
                                                }
                                                "DEL" -> {
                                                    if (enteredPin.isNotEmpty()) enteredPin = enteredPin.dropLast(1)
                                                    pinError = false
                                                }
                                                else -> {
                                                    if (enteredPin.length < 4) {
                                                        enteredPin += key
                                                        if (enteredPin.length == 4) {
                                                            if (enteredPin == vaultPin) {
                                                                isUnlocked = true
                                                                pinError = false
                                                            } else {
                                                                pinError = true
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        if (key == "DEL") {
                                            Icon(Icons.Default.Backspace, contentDescription = "حذف", tint = TextSecondary, modifier = Modifier.size(20.dp))
                                        } else {
                                            Text(
                                                text = key,
                                                fontSize = 20.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = TextPrimary
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                // Status summary header
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = DarkSurface),
                    border = BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.45f))
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = Color(0xFF10B981).copy(alpha = 0.2f),
                            modifier = Modifier.size(38.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.Default.LockOpen, contentDescription = null, tint = Color(0xFF10B981), modifier = Modifier.size(20.dp))
                            }
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "الخزنة مفتوحة ومحمية برمز PIN",
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = TextPrimary
                            )
                            Text(
                                text = "${hiddenShortcuts.size} تطبيق • ${vaultFiles.size} ملف • ${vaultPhotos.size} صورة • ${vaultVideos.size} فيديو",
                                fontSize = 11.sp,
                                color = Color(0xFF34D399)
                            )
                        }
                    }
                }

                // 4 Category Tabs: Apps, Files, Photos, Videos
                val tabs = listOf(
                    "تطبيقات (${hiddenShortcuts.size})" to Icons.Default.Apps,
                    "ملفات (${vaultFiles.size})" to Icons.Default.InsertDriveFile,
                    "صور (${vaultPhotos.size})" to Icons.Default.Image,
                    "فيديوهات (${vaultVideos.size})" to Icons.Default.Videocam
                )

                TabRow(
                    selectedTabIndex = selectedTabIndex,
                    containerColor = DarkSurface,
                    contentColor = PrimaryCyan,
                    indicator = { tabPositions ->
                        TabRowDefaults.SecondaryIndicator(
                            modifier = Modifier.tabIndicatorOffset(tabPositions[selectedTabIndex]),
                            color = PrimaryCyan
                        )
                    }
                ) {
                    tabs.forEachIndexed { index, (label, icon) ->
                        Tab(
                            selected = selectedTabIndex == index,
                            onClick = { selectedTabIndex = index },
                            text = {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(label, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                            },
                            selectedContentColor = PrimaryCyan,
                            unselectedContentColor = TextSecondary
                        )
                    }
                }

                // Add Button for Active Category
                Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
                    Button(
                        onClick = {
                            when (selectedTabIndex) {
                                0 -> showAddAppDialog = true
                                1 -> filePickerLauncher.launch(arrayOf("*/*"))
                                2 -> photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                                3 -> videoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)
                                )
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryCyan),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("btn_vault_add_item")
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, tint = DarkBackground, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = when (selectedTabIndex) {
                                0 -> "إضافة تطبيق إلى الخزنة"
                                1 -> "إضافة ملف إلى الخزنة"
                                2 -> "إضافة صورة إلى الخزنة"
                                else -> "إضافة فيديو إلى الخزنة"
                            },
                            color = DarkBackground,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }
                }

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    when (selectedTabIndex) {
                        0 -> {
                            if (hiddenShortcuts.isEmpty()) {
                                item {
                                    VaultEmptyCard(
                                        title = "لا توجد تطبيقات مخفية حالياً",
                                        subtitle = "اضغط على \"إضافة تطبيق إلى الخزنة\" لإخفاء وحماية أي تطبيق برمز PIN."
                                    )
                                }
                            } else {
                                items(hiddenShortcuts, key = { it.id }) { shortcut ->
                                    Card(
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = DarkSurface),
                                        border = BorderStroke(1.dp, DarkBorder)
                                    ) {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(14.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                                ShortcutStyledCircleAvatar(
                                                    iconColor = Color(shortcut.iconColor),
                                                    iconSymbol = shortcut.iconSymbol,
                                                    iconStyle = shortcut.iconStyle,
                                                    size = 44.dp
                                                )
                                                Spacer(modifier = Modifier.width(12.dp))
                                                Column {
                                                    Text(
                                                        text = shortcut.displayLabel,
                                                        fontWeight = FontWeight.Bold,
                                                        fontSize = 14.sp,
                                                        color = TextPrimary,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                    Text(
                                                        text = "مخفي ومحمي داخل الخزنة",
                                                        fontSize = 11.sp,
                                                        color = Color(0xFFF43F5E)
                                                    )
                                                }
                                            }

                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                Button(
                                                    onClick = { viewModel.launchAppShortcut(shortcut) },
                                                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryCyan),
                                                    shape = RoundedCornerShape(10.dp),
                                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                                                ) {
                                                    Icon(Icons.Default.PlayArrow, contentDescription = null, tint = DarkBackground, modifier = Modifier.size(16.dp))
                                                    Spacer(modifier = Modifier.width(4.dp))
                                                    Text("فتح", color = DarkBackground, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                                }
                                                IconButton(onClick = { viewModel.toggleHideShortcut(shortcut.id) }) {
                                                    Icon(Icons.Default.Visibility, contentDescription = "إظهار", tint = PrimaryCyan)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        else -> {
                            val itemsForTab = when (selectedTabIndex) {
                                1 -> vaultFiles
                                2 -> vaultPhotos
                                else -> vaultVideos
                            }
                            if (itemsForTab.isEmpty()) {
                                item {
                                    VaultEmptyCard(
                                        title = when (selectedTabIndex) {
                                            1 -> "لا توجد ملفات محفوظة في الخزنة"
                                            2 -> "لا توجد صور محفوظة في الخزنة"
                                            else -> "لا توجد فيديوهات محفوظة في الخزنة"
                                        },
                                        subtitle = "اضغط على زر الإضافة بالأعلى لحفظ العناصر داخل الخزنة المشفرة محلياً."
                                    )
                                }
                            } else {
                                items(itemsForTab, key = { it.id }) { item ->
                                    Card(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable { openVaultItemInApp(item) },
                                        shape = RoundedCornerShape(16.dp),
                                        colors = CardDefaults.cardColors(containerColor = DarkSurface),
                                        border = BorderStroke(1.dp, DarkBorder)
                                    ) {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(12.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                modifier = Modifier.weight(1f)
                                            ) {
                                                if (item.type == VaultMediaType.PHOTO) {
                                                    AsyncImage(
                                                        model = File(item.localPath),
                                                        contentDescription = item.title,
                                                        contentScale = ContentScale.Crop,
                                                        modifier = Modifier
                                                            .size(52.dp)
                                                            .clip(RoundedCornerShape(12.dp))
                                                    )
                                                } else {
                                                    Surface(
                                                        shape = RoundedCornerShape(12.dp),
                                                        color = PrimaryCyan.copy(alpha = 0.16f),
                                                        modifier = Modifier.size(48.dp)
                                                    ) {
                                                        Box(contentAlignment = Alignment.Center) {
                                                            Icon(
                                                                imageVector = if (item.type == VaultMediaType.VIDEO) Icons.Default.Videocam else Icons.Default.InsertDriveFile,
                                                                contentDescription = null,
                                                                tint = PrimaryCyan,
                                                                modifier = Modifier.size(22.dp)
                                                            )
                                                        }
                                                    }
                                                }

                                                Spacer(modifier = Modifier.width(12.dp))

                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(
                                                        text = item.title,
                                                        fontWeight = FontWeight.Bold,
                                                        fontSize = 13.sp,
                                                        color = TextPrimary,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                    Text(
                                                        text = "${item.type.labelAr} • ${Formatter.formatShortFileSize(context, item.sizeBytes)}",
                                                        fontSize = 11.sp,
                                                        color = TextSecondary
                                                    )
                                                }
                                            }

                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                IconButton(onClick = { openVaultItemInApp(item) }) {
                                                    Icon(
                                                        imageVector = if (item.type == VaultMediaType.VIDEO) Icons.Default.PlayArrow else Icons.Default.Visibility,
                                                        contentDescription = "عرض داخل التطبيق",
                                                        tint = PrimaryCyan
                                                    )
                                                }
                                                IconButton(onClick = {
                                                    vaultMediaItems = vaultMediaStore.deleteItem(item)
                                                    viewModel.showToast("تم الحذف من الخزنة")
                                                }) {
                                                    Icon(
                                                        imageVector = Icons.Default.Delete,
                                                        contentDescription = "حذف",
                                                        tint = Color(0xFFEF4444)
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    item { Spacer(modifier = Modifier.height(20.dp)) }
                }
            }
        }
    }

    // Add App to Vault Dialog
    if (showAddAppDialog) {
        val installedApps = remember { viewModel.getInstalledApps() }
        val candidates = remember(visibleShortcuts, installedApps) {
            (visibleShortcuts + installedApps.filter { app ->
                shortcuts.none { it.packageName == app.packageName && it.isHidden }
            }).distinctBy { it.id }
        }
        AlertDialog(
            onDismissRequest = { showAddAppDialog = false },
            containerColor = DarkSurface,
            title = { Text("اختر تطبيقاً لإخفائه في الخزنة", fontWeight = FontWeight.Bold, color = TextPrimary, fontSize = 16.sp) },
            text = {
                Box(modifier = Modifier.heightIn(max = 320.dp)) {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(candidates) { app ->
                            Card(
                                onClick = {
                                    val exists = shortcuts.any { it.id == app.id }
                                    if (exists) {
                                        viewModel.toggleHideShortcut(app.id)
                                    } else {
                                        viewModel.addShortcut(app.copy(isHidden = true, isActive = false))
                                    }
                                    showAddAppDialog = false
                                    viewModel.showToast("تم نقل \"${app.displayLabel}\" إلى الخزنة 🔒")
                                },
                                colors = CardDefaults.cardColors(containerColor = DarkSurfaceVariant),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Default.Apps, contentDescription = null, tint = PrimaryCyan, modifier = Modifier.size(20.dp))
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(app.displayLabel, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = TextPrimary)
                                        if (app.packageName.isNotBlank()) {
                                            Text(app.packageName, fontSize = 10.sp, color = TextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showAddAppDialog = false }) {
                    Text("إغلاق", color = PrimaryCyan)
                }
            }
        )
    }

    // In-App Fullscreen Photo Preview
    if (previewPhotoItem != null) {
        val photo = previewPhotoItem!!
        AlertDialog(
            onDismissRequest = { previewPhotoItem = null },
            containerColor = DarkSurface,
            title = { Text(photo.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            text = {
                AsyncImage(
                    model = File(photo.localPath),
                    contentDescription = photo.title,
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 220.dp, max = 380.dp)
                        .clip(RoundedCornerShape(12.dp))
                )
            },
            confirmButton = {
                TextButton(onClick = { previewPhotoItem = null }) {
                    Text("إغلاق", color = PrimaryCyan)
                }
            }
        )
    }

    // In-App File Viewer Dialog
    if (previewFileItem != null) {
        val (item, contentText) = previewFileItem!!
        AlertDialog(
            onDismissRequest = { previewFileItem = null },
            containerColor = DarkSurface,
            title = { Text(item.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 320.dp)
                        .verticalScroll(rememberScrollState())
                ) {
                    Text(text = contentText, fontSize = 12.sp, color = TextSecondary, lineHeight = 18.sp)
                }
            },
            confirmButton = {
                TextButton(onClick = { previewFileItem = null }) {
                    Text("إغلاق", color = PrimaryCyan)
                }
            }
        )
    }

    // Change PIN Dialog
    if (showChangePinDialog) {
        var newPin by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showChangePinDialog = false },
            title = { Text("تغيير رمز PIN للخزنة", fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = newPin,
                    onValueChange = { if (it.length <= 4 && it.all { ch -> ch.isDigit() }) newPin = it },
                    label = { Text("الرمز الجديد (4 أرقام)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (newPin.length == 4) {
                            viewModel.setVaultPin(newPin)
                            showChangePinDialog = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryCyan)
                ) {
                    Text("حفظ الرمز الجديد", color = DarkBackground, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showChangePinDialog = false }) {
                    Text("إلغاء", color = TextSecondary)
                }
            },
            containerColor = DarkSurface
        )
    }
}

@Composable
private fun VaultEmptyCard(title: String, subtitle: String) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = DarkSurface)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = title,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
                color = TextPrimary,
                textAlign = TextAlign.Center
            )
            Text(
                text = subtitle,
                fontSize = 12.sp,
                color = TextSecondary,
                textAlign = TextAlign.Center
            )
        }
    }
}
