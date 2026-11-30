package com.example.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PushPin
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Widgets
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ai.AiAnalysisResult
import com.example.ai.AiImageWidgetAnalyzer
import com.example.data.ai.PlaceholderWallpaperAiRepository
import com.example.data.ai.wallpaperAiPresets
import com.example.data.model.WidgetConfig
import com.example.data.model.WidgetTheme
import com.example.data.model.WidgetType
import com.example.ui.AppScreen
import com.example.ui.MainViewModel
import com.example.ui.components.WidgetPreviewCard
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkBorder
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.DarkSurfaceVariant
import com.example.ui.theme.PrimaryCyan
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AiImageWidgetStudioScreen(
    viewModel: MainViewModel,
    modifier: Modifier = Modifier
) {
    BackHandler {
        viewModel.navigateBack()
    }

    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val wallpaperAiRepo = remember { PlaceholderWallpaperAiRepository() }

    var savedBgFileUri by remember { mutableStateOf<String?>(null) }
    var loadedBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var userPromptGuide by remember { mutableStateOf("") }
    var selectedWidgetType by remember { mutableStateOf<WidgetType?>(null) }
    var selectedWidgetTheme by remember { mutableStateOf<WidgetTheme?>(null) }
    var generateAiBackground by remember { mutableStateOf(true) }
    var backgroundDimLevel by remember { mutableFloatStateOf(0.20f) }

    var isGenerating by remember { mutableStateOf(false) }
    var aiResult by remember { mutableStateOf<AiAnalysisResult?>(null) }
    var liveWidgetPreview by remember { mutableStateOf<WidgetConfig?>(null) }
    var isSavedLocally by remember { mutableStateOf(false) }
    var isRunningOnHome by remember { mutableStateOf(false) }

    suspend fun persistPickedImageToInternal(uri: Uri): Pair<String?, Bitmap?> = withContext(Dispatchers.IO) {
        try {
            val dir = File(context.filesDir, "widget_bgs").apply { mkdirs() }
            val outFile = File(dir, "widget_bg_${System.currentTimeMillis()}.jpg")
            context.contentResolver.openInputStream(uri)?.use { input ->
                FileOutputStream(outFile).use { output ->
                    input.copyTo(output, 16 * 1024)
                    output.flush()
                }
            }
            val bmp = BitmapFactory.decodeFile(outFile.absolutePath)
            Uri.fromFile(outFile).toString() to bmp
        } catch (_: Exception) {
            null to null
        }
    }

    fun generateNow(
        withAiArt: Boolean = generateAiBackground,
        customBgUri: String? = savedBgFileUri,
        customBitmap: Bitmap? = loadedBitmap
    ) {
        coroutineScope.launch {
            isGenerating = true
            isSavedLocally = false
            isRunningOnHome = false

            var bgUriToUse = customBgUri
            if (bgUriToUse == null && withAiArt) {
                val stylePreset = wallpaperAiPresets.firstOrNull {
                    when (selectedWidgetTheme) {
                        WidgetTheme.EMERALD_MINT -> it.id == "emerald_aurora"
                        WidgetTheme.SUNSET_BLAZE -> it.id == "desert_dusk"
                        WidgetTheme.COSMIC_VIOLET, WidgetTheme.CYBER_NEON -> it.id == "cosmos_neon"
                        WidgetTheme.ROYAL_AMBER -> it.id == "islamic_gold"
                        else -> it.id == "oled_prism"
                    }
                } ?: wallpaperAiPresets.first()
                val wp = wallpaperAiRepo.generateWallpaper(
                    context = context,
                    prompt = userPromptGuide.ifBlank { selectedWidgetType?.titleAr ?: "ويدجت ذكي" },
                    style = stylePreset
                )
                bgUriToUse = Uri.fromFile(File(wp.imageFilePath)).toString()
                savedBgFileUri = bgUriToUse
            }

            delay(200)
            val result = AiImageWidgetAnalyzer.generateWidgetFromAi(
                prompt = userPromptGuide,
                selectedType = selectedWidgetType,
                selectedTheme = selectedWidgetTheme,
                backgroundImageUri = bgUriToUse,
                backgroundDimLevel = backgroundDimLevel,
                bitmap = customBitmap
            )
            aiResult = result
            liveWidgetPreview = result.generatedConfig
            isGenerating = false
            viewModel.showToast("تم توليد الويدجت بالذكاء الاصطناعي بنجاح ✨")
        }
    }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            coroutineScope.launch {
                val (internalUri, bmp) = persistPickedImageToInternal(uri)
                if (internalUri != null && bmp != null) {
                    savedBgFileUri = internalUri
                    loadedBitmap = bmp
                    generateNow(
                        withAiArt = false,
                        customBgUri = internalUri,
                        customBitmap = bmp
                    )
                } else {
                    viewModel.showToast("تعذر قراءة الصورة المحددة")
                }
            }
        }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = DarkBackground,
        topBar = {
            TopAppBar(
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = Color(0xFFA855F7).copy(alpha = 0.2f),
                            modifier = Modifier.size(36.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Default.AutoAwesome,
                                    contentDescription = null,
                                    tint = Color(0xFFA855F7),
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                        Column {
                            Text(
                                text = "توليد ويدجت بالذكاء الاصطناعي",
                                fontWeight = FontWeight.Black,
                                fontSize = 16.sp,
                                color = TextPrimary
                            )
                            Text(
                                text = "بالصور أو بالوصف مع تشغيل مباشر داخل التطبيق",
                                fontSize = 11.sp,
                                color = PrimaryCyan
                            )
                        }
                    }
                },
                navigationIcon = {
                    IconButton(
                        onClick = { viewModel.navigateBack() },
                        modifier = Modifier.testTag("btn_back_ai_widget")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "رجوع",
                            tint = TextPrimary
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = DarkBackground)
            )
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Card matching screenshot: AI Generate & Upload Photo + Background Dim Slider
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = DarkSurface),
                    border = BorderStroke(1.dp, Color(0xFF8B5CF6).copy(alpha = 0.45f))
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = Color(0xFF8B5CF6).copy(alpha = 0.2f),
                                    modifier = Modifier.size(34.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Default.AutoAwesome,
                                            contentDescription = null,
                                            tint = Color(0xFFA855F7),
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = "تخصيص الويدجت والمظهر بالذكاء",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    color = TextPrimary
                                )
                            }

                            if (savedBgFileUri != null || liveWidgetPreview != null) {
                                TextButton(
                                    onClick = {
                                        savedBgFileUri = null
                                        loadedBitmap = null
                                        aiResult = null
                                        liveWidgetPreview = null
                                        isSavedLocally = false
                                        isRunningOnHome = false
                                    }
                                ) {
                                    Icon(Icons.Default.Delete, contentDescription = null, tint = Color(0xFFF43F5E), modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("مسح", color = Color(0xFFF43F5E), fontSize = 11.sp)
                                }
                            }
                        }

                        Text(
                            text = "اختر نمط الويدجت أو ولّد ويدجت بالذكاء من وصف أو من صورة من هاتفك:",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )

                        // Dual side-by-side action buttons matching Image 3
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            // Left: Upload Photo
                            OutlinedButton(
                                onClick = {
                                    photoPickerLauncher.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("btn_upload_widget_photo"),
                                shape = RoundedCornerShape(14.dp),
                                border = BorderStroke(1.dp, Color(0xFF1D4ED8).copy(alpha = 0.7f)),
                                colors = ButtonDefaults.outlinedButtonColors(
                                    containerColor = Color(0xFF0E1D3B),
                                    contentColor = Color(0xFF60A5FA)
                                )
                            ) {
                                Icon(
                                    imageVector = Icons.Default.AddPhotoAlternate,
                                    contentDescription = null,
                                    tint = Color(0xFF38BDF8),
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "رفع صورة من الهاتف",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp,
                                    maxLines = 1
                                )
                            }

                            // Right: Generate with AI
                            Button(
                                onClick = {
                                    savedBgFileUri = null
                                    loadedBitmap = null
                                    generateNow(withAiArt = generateAiBackground, customBgUri = null, customBitmap = null)
                                },
                                enabled = !isGenerating,
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("btn_generate_widget_ai"),
                                shape = RoundedCornerShape(14.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF4C1D95),
                                    contentColor = Color(0xFFE9D5FF)
                                )
                            ) {
                                if (isGenerating) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(16.dp),
                                        color = Color.White,
                                        strokeWidth = 2.dp
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("جاري التوليد...", fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                } else {
                                    Icon(
                                        imageVector = Icons.Default.AutoAwesome,
                                        contentDescription = null,
                                        tint = Color(0xFFC084FC),
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("توليد بالذكاء", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                }
                            }
                        }

                        // Dim slider
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "مستوى تعتيم الخلفية:",
                                    fontSize = 12.sp,
                                    color = TextSecondary
                                )
                                Text(
                                    text = "${(backgroundDimLevel * 100).toInt()}%",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = PrimaryCyan
                                )
                            }
                            Slider(
                                value = backgroundDimLevel,
                                onValueChange = { newDim ->
                                    backgroundDimLevel = newDim
                                    liveWidgetPreview = liveWidgetPreview?.copy(backgroundDimLevel = newDim)
                                },
                                valueRange = 0f..0.85f,
                                colors = SliderDefaults.colors(
                                    thumbColor = PrimaryCyan,
                                    activeTrackColor = PrimaryCyan,
                                    inactiveTrackColor = Color(0xFF334155)
                                )
                            )
                        }

                        // Toggle whether AI generates background art or uses clean theme gradients
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "إنشاء خلفية هندسية بالذكاء تلقائياً مع الويدجت",
                                fontSize = 11.sp,
                                color = TextSecondary,
                                modifier = Modifier.weight(1f)
                            )
                            Switch(
                                checked = generateAiBackground,
                                onCheckedChange = { generateAiBackground = it },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = DarkBackground,
                                    checkedTrackColor = PrimaryCyan
                                )
                            )
                        }

                        // Prompt Input
                        OutlinedTextField(
                            value = userPromptGuide,
                            onValueChange = { userPromptGuide = it },
                            label = { Text("وصف الويدجت المطلوب (أو عنوان مخصص)") },
                            placeholder = { Text("مثال: مواقيت الصلاة بلمسة ذهبية، ساعة رقمية نيون، عداد تسبيح...") },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("ai_widget_prompt_input"),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = DarkSurfaceVariant,
                                unfocusedContainerColor = DarkSurfaceVariant,
                                focusedBorderColor = PrimaryCyan,
                                unfocusedBorderColor = DarkBorder,
                                focusedTextColor = TextPrimary,
                                unfocusedTextColor = TextPrimary
                            )
                        )

                        // Widget Type Selection Chips
                        Text(
                            text = "نوع الويدجت التفاعلي:",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryCyan
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FilterChip(
                                selected = selectedWidgetType == null,
                                onClick = { selectedWidgetType = null },
                                label = { Text("تلقائي بالذكاء ✨", fontSize = 11.sp) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = PrimaryCyan.copy(alpha = 0.25f),
                                    selectedLabelColor = PrimaryCyan
                                )
                            )
                            listOf(
                                WidgetType.DIGITAL_CLOCK,
                                WidgetType.ANALOG_CLOCK,
                                WidgetType.PRAYER_TIMES,
                                WidgetType.WEATHER_FORECAST_PRO,
                                WidgetType.DAILY_QURAN_AYAH,
                                WidgetType.QUICK_NOTES,
                                WidgetType.DAILY_QUOTE,
                                WidgetType.HABIT_COUNTER,
                                WidgetType.BATTERY_DEVICE,
                                WidgetType.APP_SHORTCUTS
                            ).forEach { wType ->
                                val isSelected = selectedWidgetType == wType
                                FilterChip(
                                    selected = isSelected,
                                    onClick = {
                                        selectedWidgetType = if (isSelected) null else wType
                                        liveWidgetPreview = liveWidgetPreview?.copy(type = wType)
                                    },
                                    label = { Text(wType.titleAr, fontSize = 11.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = PrimaryCyan.copy(alpha = 0.25f),
                                        selectedLabelColor = PrimaryCyan
                                    )
                                )
                            }
                        }

                        // Theme Selection Chips
                        Text(
                            text = "السمة والألوان:",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryCyan
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FilterChip(
                                selected = selectedWidgetTheme == null,
                                onClick = { selectedWidgetTheme = null },
                                label = { Text("تلقائي 🎨", fontSize = 11.sp) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Color(0xFFA855F7).copy(alpha = 0.25f),
                                    selectedLabelColor = Color(0xFFE9D5FF)
                                )
                            )
                            WidgetTheme.values().forEach { wTheme ->
                                val isSelected = selectedWidgetTheme == wTheme
                                FilterChip(
                                    selected = isSelected,
                                    onClick = {
                                        selectedWidgetTheme = if (isSelected) null else wTheme
                                        liveWidgetPreview = liveWidgetPreview?.copy(
                                            theme = wTheme,
                                            customPrimaryColor = null,
                                            customSecondaryColor = null,
                                            customTextColor = if (savedBgFileUri != null) 0xFFFAFAFA else wTheme.textColor
                                        )
                                    },
                                    label = { Text(wTheme.titleAr, fontSize = 11.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = Color(wTheme.accentColor).copy(alpha = 0.25f),
                                        selectedLabelColor = TextPrimary
                                    )
                                )
                            }
                        }
                    }
                }
            }

            // Preset Instant Samples Row
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "نماذج جاهزة للتوليد والتشغيل بنقرة واحدة:",
                        color = TextPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        items(AiImageWidgetAnalyzer.samplePresets) { sample ->
                            Surface(
                                onClick = {
                                    val res = AiImageWidgetAnalyzer.createFromPreset(sample)
                                    aiResult = res
                                    liveWidgetPreview = res.generatedConfig
                                    selectedWidgetType = sample.targetType
                                    selectedWidgetTheme = sample.targetTheme
                                    savedBgFileUri = null
                                    loadedBitmap = null
                                    isSavedLocally = false
                                    isRunningOnHome = false
                                },
                                color = DarkSurface,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.dp, Color(sample.previewAccentColor).copy(alpha = 0.6f))
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(10.dp)
                                            .clip(CircleShape)
                                            .background(Color(sample.previewAccentColor))
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = sample.labelAr,
                                        fontSize = 11.sp,
                                        color = TextPrimary,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Live Interactive Working Widget Preview & Run Actions
            val previewConfig = liveWidgetPreview
            if (previewConfig != null) {
                item {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        colors = CardDefaults.cardColors(containerColor = DarkSurface),
                        border = BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.5f))
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Default.CheckCircle,
                                        contentDescription = null,
                                        tint = Color(0xFF34D399),
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "معاينة وتشغيل الويدجت المباشر",
                                        fontWeight = FontWeight.Black,
                                        fontSize = 15.sp,
                                        color = TextPrimary
                                    )
                                }
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = Color(0xFF065F46)
                                ) {
                                    Text(
                                        text = "يعمل مباشرة ⚡",
                                        color = Color(0xFF34D399),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }
                            }

                            if (aiResult != null) {
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Surface(shape = RoundedCornerShape(6.dp), color = DarkSurfaceVariant) {
                                        Text(
                                            text = "النوع: ${previewConfig.type.titleAr}",
                                            color = TextPrimary,
                                            fontSize = 10.sp,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                        )
                                    }
                                    Surface(shape = RoundedCornerShape(6.dp), color = DarkSurfaceVariant) {
                                        Text(
                                            text = "السمة: ${previewConfig.theme.titleAr}",
                                            color = TextPrimary,
                                            fontSize = 10.sp,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                        )
                                    }
                                }
                            }

                            // Live Interactive Working Widget
                            WidgetPreviewCard(
                                config = previewConfig,
                                isInteractive = true,
                                onCounterIncrement = {
                                    liveWidgetPreview = previewConfig.copy(
                                        counterValue = previewConfig.counterValue + previewConfig.counterStep
                                    )
                                }
                            )

                            // Run inside app (Home Screen) button
                            Button(
                                onClick = {
                                    viewModel.saveAiGeneratedWidget(previewConfig) {
                                        isSavedLocally = true
                                    }
                                    viewModel.setActiveForLauncher(previewConfig.id)
                                    isRunningOnHome = true
                                    viewModel.showToast("تم تشغيل الويدجت على الشاشة الرئيسية داخل التطبيق! ⚡")
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("btn_run_ai_widget_home"),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (isRunningOnHome) Color(0xFF065F46) else Color(0xFF10B981)
                                ),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(
                                    imageVector = if (isRunningOnHome) Icons.Default.Check else Icons.Default.PlayArrow,
                                    contentDescription = null,
                                    tint = if (isRunningOnHome) Color(0xFF34D399) else DarkBackground,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (isRunningOnHome) "يعمل الآن على الشاشة الرئيسية ✅" else "تشغيل الويدجت داخل التطبيق (الشاشة الرئيسية) ⚡",
                                    color = if (isRunningOnHome) Color(0xFF34D399) else DarkBackground,
                                    fontWeight = FontWeight.Black,
                                    fontSize = 12.sp
                                )
                            }

                            // Pin to Phone Home Screen
                            Button(
                                onClick = {
                                    viewModel.saveAiGeneratedWidget(previewConfig) {
                                        isSavedLocally = true
                                    }
                                    viewModel.setActiveForLauncher(previewConfig.id)
                                    viewModel.pinToHomeScreen(previewConfig)
                                },
                                modifier = Modifier.fillMaxWidth(),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryCyan),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(Icons.Default.PushPin, contentDescription = null, tint = DarkBackground, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "تثبيت على شاشة الهاتف الرئيسية 📌",
                                    color = DarkBackground,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Button(
                                    onClick = {
                                        viewModel.navigateTo(AppScreen.Editor(baseTemplate = previewConfig))
                                    },
                                    modifier = Modifier.weight(1f),
                                    colors = ButtonDefaults.buttonColors(containerColor = DarkSurfaceVariant),
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Icon(Icons.Default.Edit, contentDescription = null, tint = TextPrimary, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("تعديل في المحرر", color = TextPrimary, fontSize = 12.sp)
                                }

                                Button(
                                    onClick = {
                                        viewModel.saveAiGeneratedWidget(previewConfig) {
                                            isSavedLocally = true
                                            viewModel.navigateTo(AppScreen.AllWidgets)
                                        }
                                    },
                                    modifier = Modifier.weight(1f),
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B)),
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Icon(Icons.Default.Widgets, contentDescription = null, tint = PrimaryCyan, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("حفظ في الويدجات", color = PrimaryCyan, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }

            // Sharia / Safety Verification Card
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF064E3B).copy(alpha = 0.25f)),
                    border = BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.4f))
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.Security,
                            contentDescription = null,
                            tint = Color(0xFF34D399),
                            modifier = Modifier.size(22.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "جميع التصاميم والخلفيات المولدة بالذكاء خالية تماماً من صور النساء والحيوانات وذوات الأرواح، وتعمل كويدجات تفاعلية حية داخل التطبيق وخارجه.",
                            fontSize = 11.sp,
                            color = TextSecondary,
                            lineHeight = 16.sp
                        )
                    }
                }
            }

            item { Spacer(modifier = Modifier.height(20.dp)) }
        }
    }
}
