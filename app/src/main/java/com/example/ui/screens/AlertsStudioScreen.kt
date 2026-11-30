package com.example.ui.screens

import android.media.MediaPlayer
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.VolumeOff
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.TimePickerDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.data.model.WidgetAlert
import com.example.device.IslamicTimeCalculator
import com.example.ui.MainViewModel
import com.example.ui.components.OfflineStatusBadge
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkBorder
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.DarkSurfaceVariant
import com.example.ui.theme.PrimaryCyan
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import java.util.Calendar

data class AlertSoundPreset(
    val id: String,
    val title: String,
    val iconDesc: String,
    val resId: Int?,
    val customUri: String? = null
)

val availableAlertSounds = listOf(
    AlertSoundPreset("alert_sound", "رنين التنبيه التفاعلي", "🔔", R.raw.alert_sound),
    AlertSoundPreset("adhan_chime", "أذان الحرم المكي الشريف", "🕌", R.raw.adhan_chime),
    AlertSoundPreset("quran_recitation", "تلاوة قرآنية هادئة", "📖", R.raw.quran_recitation),
    AlertSoundPreset("silent", "صامت (اهتزاز فقط)", "🔕", null)
)

private val weekDaysArabic = listOf(
    Calendar.SUNDAY to "الأحد",
    Calendar.MONDAY to "الإثنين",
    Calendar.TUESDAY to "الثلاثاء",
    Calendar.WEDNESDAY to "الأربعاء",
    Calendar.THURSDAY to "الخميس",
    Calendar.FRIDAY to "الجمعة",
    Calendar.SATURDAY to "السبت"
)

private data class IslamicAlertPresetItem(
    val id: String,
    val title: String,
    val hour: Int,
    val minute: Int,
    val soundId: String,
    val isDaily: Boolean,
    val days: List<Int>,
    val categoryLabel: String
)

private fun parseHm(hm: String): Pair<Int, Int> {
    val parts = hm.split(":")
    val h = parts.getOrNull(0)?.toIntOrNull()?.coerceIn(0, 23) ?: 5
    val m = parts.getOrNull(1)?.toIntOrNull()?.coerceIn(0, 59) ?: 0
    return h to m
}

private fun subtractMinutes(hour: Int, minute: Int, deltaMinutes: Int): Pair<Int, Int> {
    val total = ((hour * 60 + minute - deltaMinutes) % 1440 + 1440) % 1440
    return (total / 60) to (total % 60)
}

private fun buildIslamicAlertPresets(): List<IslamicAlertPresetItem> {
    val schedule = IslamicTimeCalculator.calculatePrayerTimes()
    val (fajrH, fajrM) = parseHm(schedule.fajr)
    val (dhuhrH, dhuhrM) = parseHm(schedule.dhuhr)
    val (asrH, asrM) = parseHm(schedule.asr)
    val (maghribH, maghribM) = parseHm(schedule.maghrib)
    val (ishaH, ishaM) = parseHm(schedule.isha)
    val (suhoorH, suhoorM) = subtractMinutes(fajrH, fajrM, 45)
    val allDays = listOf(1, 2, 3, 4, 5, 6, 7)

    return listOf(
        IslamicAlertPresetItem("fajr", "صلاة الفجر 🕌", fajrH, fajrM, "adhan_chime", true, allDays, "الصلاة"),
        IslamicAlertPresetItem("dhuhr", "صلاة الظهر 🕌", dhuhrH, dhuhrM, "adhan_chime", true, allDays, "الصلاة"),
        IslamicAlertPresetItem("asr", "صلاة العصر 🕌", asrH, asrM, "adhan_chime", true, allDays, "الصلاة"),
        IslamicAlertPresetItem("maghrib", "صلاة المغرب 🕌", maghribH, maghribM, "adhan_chime", true, allDays, "الصلاة"),
        IslamicAlertPresetItem("isha", "صلاة العشاء 🕌", ishaH, ishaM, "adhan_chime", true, allDays, "الصلاة"),
        IslamicAlertPresetItem("suhoor", "وقت السحور 🌙", suhoorH, suhoorM, "quran_recitation", true, allDays, "السحور"),
        IslamicAlertPresetItem(
            "fasting_mon_thu",
            "صيام الإثنين والخميس 🤲",
            suhoorH,
            suhoorM,
            "adhan_chime",
            false,
            listOf(Calendar.MONDAY, Calendar.THURSDAY),
            "الصيام"
        ),
        IslamicAlertPresetItem("iftar", "إفطار الصائم 🌅", maghribH, maghribM, "adhan_chime", true, allDays, "الصيام"),
        IslamicAlertPresetItem("morning_adhkar", "أذكار الصباح ☀️", 6, 30, "quran_recitation", true, allDays, "الأذكار"),
        IslamicAlertPresetItem("evening_adhkar", "أذكار المساء 🌆", 17, 15, "quran_recitation", true, allDays, "الأذكار"),
        IslamicAlertPresetItem("qiyam", "قيام الليل ✨", 3, 30, "quran_recitation", true, allDays, "عبادات"),
        IslamicAlertPresetItem(
            "friday_hour",
            "ساعة الاستجابة يوم الجمعة 🕌",
            17,
            0,
            "quran_recitation",
            false,
            listOf(Calendar.FRIDAY),
            "الجمعة"
        )
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AlertsStudioScreen(
    viewModel: MainViewModel,
    modifier: Modifier = Modifier
) {
    BackHandler {
        viewModel.navigateBack()
    }

    val alerts by viewModel.alerts.collectAsState()
    val is24HourFormat by viewModel.is24HourFormat.collectAsState()
    var showAddDialog by remember { mutableStateOf(false) }
    val islamicPresets = remember { buildIslamicAlertPresets() }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = DarkBackground,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "التنبيهات والأذان والصيام",
                            fontWeight = FontWeight.Bold,
                            fontSize = 17.sp,
                            color = TextPrimary
                        )
                        Text(
                            text = "تخصيص الأيام، أوقات الصلاة، السحور والصيام",
                            fontSize = 11.sp,
                            color = PrimaryCyan
                        )
                    }
                },
                navigationIcon = {
                    IconButton(
                        onClick = { viewModel.navigateBack() },
                        modifier = Modifier.testTag("btn_back_alerts")
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "رجوع", tint = TextPrimary)
                    }
                },
                actions = {
                    OfflineStatusBadge(modifier = Modifier.padding(end = 12.dp))
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = DarkBackground)
            )
        },
        floatingActionButton = {
            Button(
                onClick = { showAddDialog = true },
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryCyan),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.testTag("btn_add_alert")
            ) {
                Icon(Icons.Default.Add, contentDescription = null, tint = DarkBackground)
                Spacer(modifier = Modifier.width(6.dp))
                Text("إضافة تنبيه جديد", color = DarkBackground, fontWeight = FontWeight.Bold)
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // 12-Hour vs 24-Hour Format Switch Card
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = DarkSurface),
                    border = BorderStroke(1.dp, PrimaryCyan.copy(alpha = 0.5f))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            Surface(
                                shape = CircleShape,
                                color = PrimaryCyan.copy(alpha = 0.2f),
                                modifier = Modifier.size(42.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Default.Schedule,
                                        contentDescription = null,
                                        tint = PrimaryCyan,
                                        modifier = Modifier.size(24.dp)
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.width(12.dp))

                            Column {
                                Text(
                                    text = if (is24HourFormat) "نظام 24 ساعة (00:00 - 23:59)" else "نظام 12 ساعة (ص / م)",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    color = TextPrimary
                                )
                                Text(
                                    text = if (is24HourFormat) "معطل ص/م - التوقيت 24 ساعة" else "مفعل ص/م - التوقيت 12 ساعة",
                                    fontSize = 11.sp,
                                    color = if (is24HourFormat) PrimaryCyan else TextSecondary
                                )
                            }
                        }

                        Switch(
                            checked = is24HourFormat,
                            onCheckedChange = { viewModel.toggle24HourFormat(it) },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = DarkBackground,
                                checkedTrackColor = PrimaryCyan
                            )
                        )
                    }
                }
            }

            // Updated Info Card (without manual typing mention)
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = DarkSurface),
                    border = BorderStroke(1.dp, DarkBorder)
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = PrimaryCyan.copy(alpha = 0.2f),
                            modifier = Modifier.size(42.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Default.Alarm,
                                    contentDescription = null,
                                    tint = PrimaryCyan,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                text = "تنبيهات مخصصة بالأيام والأصوات",
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = TextPrimary
                            )
                            Text(
                                text = "اختر التوقيت وأيام الأسبوع أو يومياً، واختر صوت الأذان أو التنبيه وتعمل التنبيهات حتى عند إغلاق التطبيق.",
                                fontSize = 11.sp,
                                color = TextSecondary,
                                lineHeight = 16.sp
                            )
                        }
                    }
                }
            }

            // Islamic & Spiritual Alert Presets Section (Prayer Times, Suhoor, Fasting, Adhkar)
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = DarkSurface),
                    border = BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.45f))
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.Mosque,
                                    contentDescription = null,
                                    tint = Color(0xFF34D399),
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "أوقات الصلاة والسحور والصيام 🕌",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    color = TextPrimary
                                )
                            }

                            TextButton(
                                onClick = {
                                    islamicPresets.take(5).forEach { p ->
                                        val sound = availableAlertSounds.find { it.id == p.soundId } ?: availableAlertSounds[1]
                                        viewModel.addOrUpdateAlert(
                                            WidgetAlert(
                                                id = "preset_${p.id}",
                                                title = p.title,
                                                hour = p.hour,
                                                minute = p.minute,
                                                repeatMode = "يومياً",
                                                isDaily = true,
                                                selectedDays = p.days,
                                                soundEnabled = true,
                                                soundId = sound.id,
                                                soundTitle = "${sound.iconDesc} ${sound.title}"
                                            )
                                        )
                                    }
                                    viewModel.showToast("تمت إضافة مواقيت الصلوات الخمس يومياً 🕌")
                                }
                            ) {
                                Text("إضافة الصلوات الخمس", fontSize = 11.sp, color = Color(0xFF34D399), fontWeight = FontWeight.Bold)
                            }
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            islamicPresets.forEach { preset ->
                                val timeFormatted = WidgetAlert(
                                    title = preset.title,
                                    hour = preset.hour,
                                    minute = preset.minute
                                ).formatTime(is24HourFormat)

                                Surface(
                                    onClick = {
                                        val sound = availableAlertSounds.find { it.id == preset.soundId } ?: availableAlertSounds[0]
                                        viewModel.addOrUpdateAlert(
                                            WidgetAlert(
                                                title = preset.title,
                                                hour = preset.hour,
                                                minute = preset.minute,
                                                repeatMode = if (preset.isDaily) "يومياً" else "مخصص",
                                                isDaily = preset.isDaily,
                                                selectedDays = preset.days,
                                                soundEnabled = true,
                                                soundId = sound.id,
                                                soundTitle = "${sound.iconDesc} ${sound.title}"
                                            )
                                        )
                                    },
                                    shape = RoundedCornerShape(12.dp),
                                    color = DarkSurfaceVariant,
                                    border = BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.4f))
                                ) {
                                    Column(
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                        verticalArrangement = Arrangement.spacedBy(2.dp)
                                    ) {
                                        Text(
                                            text = preset.title,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = TextPrimary
                                        )
                                        Text(
                                            text = "$timeFormatted • ${if (preset.isDaily) "يومياً" else preset.categoryLabel}",
                                            fontSize = 10.sp,
                                            color = Color(0xFF34D399)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            items(alerts, key = { it.id }) { alert ->
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = DarkSurface),
                    border = BorderStroke(
                        1.dp,
                        if (alert.isEnabled) PrimaryCyan.copy(alpha = 0.4f) else DarkBorder
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = alert.formatTime(is24HourFormat),
                                    fontWeight = FontWeight.Black,
                                    fontSize = 24.sp,
                                    color = if (alert.isEnabled) PrimaryCyan else TextSecondary
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Surface(
                                    color = DarkSurfaceVariant,
                                    shape = RoundedCornerShape(6.dp)
                                ) {
                                    Text(
                                        text = alert.displayRepeatLabel(),
                                        fontSize = 10.sp,
                                        color = TextSecondary,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                        maxLines = 2
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(4.dp))

                            Text(
                                text = alert.title,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = TextPrimary
                            )

                            Spacer(modifier = Modifier.height(2.dp))

                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = if (alert.soundId == "silent") Icons.Default.VolumeOff else Icons.Default.VolumeUp,
                                    contentDescription = null,
                                    tint = PrimaryCyan,
                                    modifier = Modifier.size(13.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = alert.soundTitle,
                                    fontSize = 11.sp,
                                    color = TextSecondary
                                )
                            }
                        }

                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = { viewModel.testTriggerAlert(alert) },
                                modifier = Modifier.size(36.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.NotificationsActive,
                                    contentDescription = "اختبار التنبيه",
                                    tint = PrimaryCyan,
                                    modifier = Modifier.size(20.dp)
                                )
                            }

                            IconButton(
                                onClick = { viewModel.deleteAlert(alert.id) },
                                modifier = Modifier.size(36.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Delete,
                                    contentDescription = "حذف",
                                    tint = Color(0xFFEF4444),
                                    modifier = Modifier.size(18.dp)
                                )
                            }

                            Spacer(modifier = Modifier.width(4.dp))

                            Switch(
                                checked = alert.isEnabled,
                                onCheckedChange = { viewModel.toggleAlert(alert.id) },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = DarkBackground,
                                    checkedTrackColor = PrimaryCyan
                                )
                            )
                        }
                    }
                }
            }

            item {
                Spacer(modifier = Modifier.height(80.dp))
            }
        }
    }

    if (showAddDialog) {
        AddAlertDialog(
            is24Hour = is24HourFormat,
            presets = islamicPresets,
            onDismiss = { showAddDialog = false },
            onSave = { alert ->
                viewModel.addOrUpdateAlert(alert)
                showAddDialog = false
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun AddAlertDialog(
    is24Hour: Boolean,
    presets: List<IslamicAlertPresetItem>,
    onDismiss: () -> Unit,
    onSave: (WidgetAlert) -> Unit
) {
    val context = LocalContext.current
    var title by remember { mutableStateOf("تذكير جديد") }
    var hour by remember { mutableIntStateOf(5) }
    var minute by remember { mutableIntStateOf(30) }
    var isDaily by remember { mutableStateOf(true) }
    var selectedDays by remember { mutableStateOf(listOf(1, 2, 3, 4, 5, 6, 7)) }
    var vibrate by remember { mutableStateOf(true) }
    var selectedSound by remember { mutableStateOf(availableAlertSounds[0]) }
    var showTimePickerDialog by remember { mutableStateOf(false) }

    var previewPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var isPreviewing by remember { mutableStateOf(false) }

    fun stopPreview() {
        previewPlayer?.stop()
        previewPlayer?.release()
        previewPlayer = null
        isPreviewing = false
    }

    fun playPreview(sound: AlertSoundPreset) {
        stopPreview()
        try {
            val mp = if (sound.customUri != null) {
                MediaPlayer.create(context, Uri.parse(sound.customUri))
            } else if (sound.resId != null) {
                MediaPlayer.create(context, sound.resId)
            } else null

            if (mp != null) {
                previewPlayer = mp
                mp.setOnCompletionListener {
                    isPreviewing = false
                    stopPreview()
                }
                mp.start()
                isPreviewing = true
            }
        } catch (_: Exception) {
            isPreviewing = false
        }
    }

    val audioPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            val fileName = uri.lastPathSegment?.substringAfterLast('/') ?: "صوت من الهاتف"
            val customPreset = AlertSoundPreset(
                id = "custom_phone_audio",
                title = "صوت مخصص: $fileName",
                iconDesc = "📱",
                resId = null,
                customUri = uri.toString()
            )
            selectedSound = customPreset
            playPreview(customPreset)
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            previewPlayer?.release()
            previewPlayer = null
        }
    }

    AlertDialog(
        onDismissRequest = {
            stopPreview()
            onDismiss()
        },
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Alarm, contentDescription = null, tint = PrimaryCyan)
                Spacer(modifier = Modifier.width(8.dp))
                Text("إضافة تنبيه وتخصيص الأيام", fontWeight = FontWeight.Bold, fontSize = 16.sp)
            }
        },
        text = {
            LazyColumn(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item {
                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it },
                        label = { Text("عنوان التنبيه") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                // Prayer, Suhoor, Fasting & Adhkar Quick Selectors
                item {
                    Text(
                        text = "قوالب الصلاة والسحور والصيام:",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF34D399)
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        presets.forEach { preset ->
                            FilterChip(
                                selected = title == preset.title && hour == preset.hour && minute == preset.minute,
                                onClick = {
                                    title = preset.title
                                    hour = preset.hour
                                    minute = preset.minute
                                    isDaily = preset.isDaily
                                    selectedDays = preset.days
                                    availableAlertSounds.find { it.id == preset.soundId }?.let {
                                        selectedSound = it
                                    }
                                },
                                label = { Text(preset.title, fontSize = 11.sp) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Color(0xFF10B981).copy(alpha = 0.25f)
                                )
                            )
                        }
                    }
                }

                // Visual Time Selector (Clock Dialog + Stepper Controls, NO manual typing)
                item {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = DarkSurfaceVariant),
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, PrimaryCyan.copy(alpha = 0.35f))
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            val formattedTime = WidgetAlert(
                                title = "",
                                hour = hour,
                                minute = minute
                            ).formatTime(is24Hour)

                            Text(
                                text = formattedTime,
                                fontWeight = FontWeight.Black,
                                fontSize = 28.sp,
                                color = PrimaryCyan
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                // Hour stepper
                                Column(
                                    modifier = Modifier.weight(1f),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text("الساعة", fontSize = 11.sp, color = TextSecondary)
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        IconButton(onClick = { hour = (hour + 23) % 24 }) {
                                            Icon(Icons.Default.Remove, contentDescription = "إنقاص الساعة", tint = PrimaryCyan)
                                        }
                                        Text(
                                            text = String.format(java.util.Locale.US, "%02d", hour),
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 16.sp,
                                            color = TextPrimary
                                        )
                                        IconButton(onClick = { hour = (hour + 1) % 24 }) {
                                            Icon(Icons.Default.Add, contentDescription = "زيادة الساعة", tint = PrimaryCyan)
                                        }
                                    }
                                }

                                // Minute stepper
                                Column(
                                    modifier = Modifier.weight(1f),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text("الدقيقة", fontSize = 11.sp, color = TextSecondary)
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        IconButton(onClick = { minute = (minute + 59) % 60 }) {
                                            Icon(Icons.Default.Remove, contentDescription = "إنقاص الدقيقة", tint = PrimaryCyan)
                                        }
                                        Text(
                                            text = String.format(java.util.Locale.US, "%02d", minute),
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 16.sp,
                                            color = TextPrimary
                                        )
                                        IconButton(onClick = { minute = (minute + 1) % 60 }) {
                                            Icon(Icons.Default.Add, contentDescription = "زيادة الدقيقة", tint = PrimaryCyan)
                                        }
                                    }
                                }
                            }

                            OutlinedButton(
                                onClick = { showTimePickerDialog = true },
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, PrimaryCyan.copy(alpha = 0.6f)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Default.Schedule, contentDescription = null, tint = PrimaryCyan, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("اختيار الوقت من الساعة", color = PrimaryCyan, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }

                // Custom Days of the Week & Daily Selection
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "تخصيص الأيام:",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryCyan
                        )

                        FilterChip(
                            selected = isDaily,
                            onClick = {
                                if (isDaily) {
                                    isDaily = false
                                    if (selectedDays.size >= 7) {
                                        selectedDays = listOf(Calendar.FRIDAY)
                                    }
                                } else {
                                    isDaily = true
                                    selectedDays = listOf(1, 2, 3, 4, 5, 6, 7)
                                }
                            },
                            label = { Text("يومياً (طوال الأسبوع)", fontSize = 12.sp, fontWeight = FontWeight.Bold) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = PrimaryCyan.copy(alpha = 0.25f),
                                selectedLabelColor = PrimaryCyan
                            )
                        )

                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            weekDaysArabic.forEach { (dayConst, dayName) ->
                                val isChecked = isDaily || selectedDays.contains(dayConst)
                                FilterChip(
                                    selected = isChecked,
                                    onClick = {
                                        val updated = if (isDaily) {
                                            weekDaysArabic.map { it.first }.filterNot { it == dayConst }
                                        } else if (selectedDays.contains(dayConst)) {
                                            val remaining = selectedDays.filterNot { it == dayConst }
                                            remaining.ifEmpty { listOf(dayConst) }
                                        } else {
                                            selectedDays + dayConst
                                        }
                                        selectedDays = updated
                                        isDaily = updated.size >= 7
                                    },
                                    label = { Text(dayName, fontSize = 11.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = PrimaryCyan.copy(alpha = 0.25f),
                                        selectedLabelColor = PrimaryCyan
                                    )
                                )
                            }
                        }
                    }
                }

                // Sound Selector
                item {
                    Text(
                        text = "🔊 صوت التنبيه:",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = PrimaryCyan
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        availableAlertSounds.forEach { sound ->
                            val isSelected = selectedSound.id == sound.id
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = if (isSelected) PrimaryCyan.copy(alpha = 0.2f) else DarkSurfaceVariant,
                                border = BorderStroke(1.dp, if (isSelected) PrimaryCyan else Color.Transparent),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        selectedSound = sound
                                        playPreview(sound)
                                    }
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 10.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text(sound.iconDesc, fontSize = 16.sp)
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(
                                            text = sound.title,
                                            fontSize = 12.sp,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                            color = if (isSelected) PrimaryCyan else TextPrimary
                                        )
                                    }

                                    if (sound.resId != null) {
                                        IconButton(
                                            onClick = {
                                                if (isPreviewing && selectedSound.id == sound.id) {
                                                    stopPreview()
                                                } else {
                                                    selectedSound = sound
                                                    playPreview(sound)
                                                }
                                            },
                                            modifier = Modifier.size(28.dp)
                                        ) {
                                            Icon(
                                                imageVector = if (isPreviewing && selectedSound.id == sound.id) Icons.Default.Stop else Icons.Default.PlayArrow,
                                                contentDescription = "معاينة الصوت",
                                                tint = if (isSelected) PrimaryCyan else TextSecondary,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = Color(0xFF1E293B),
                            border = BorderStroke(1.dp, PrimaryCyan.copy(alpha = 0.5f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { audioPickerLauncher.launch("audio/*") }
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 10.dp, horizontal = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center
                            ) {
                                Icon(Icons.Default.VolumeUp, contentDescription = null, tint = PrimaryCyan, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("📁 رفع صوت مخصص من الهاتف (MP3/WAV)", color = PrimaryCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }

                // Vibration Toggle
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("الاهتزاز عند التنبيه", color = TextPrimary, fontSize = 13.sp)
                        Switch(
                            checked = vibrate,
                            onCheckedChange = { vibrate = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = DarkBackground,
                                checkedTrackColor = PrimaryCyan
                            )
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    stopPreview()
                    val repeatText = if (isDaily || selectedDays.size >= 7) "يومياً" else "أيام مخصصة"
                    val alert = WidgetAlert(
                        title = title.ifBlank { "تنبيه" },
                        hour = hour,
                        minute = minute,
                        repeatMode = repeatText,
                        isDaily = isDaily,
                        selectedDays = if (isDaily) listOf(1, 2, 3, 4, 5, 6, 7) else selectedDays,
                        vibrateEnabled = vibrate,
                        soundEnabled = selectedSound.id != "silent",
                        soundId = selectedSound.id,
                        soundTitle = "${selectedSound.iconDesc} ${selectedSound.title}",
                        customAudioUri = selectedSound.customUri
                    )
                    onSave(alert)
                },
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryCyan)
            ) {
                Text("حفظ التنبيه", color = DarkBackground, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = {
                stopPreview()
                onDismiss()
            }) {
                Text("إلغاء", color = TextSecondary)
            }
        },
        containerColor = DarkSurface
    )

    if (showTimePickerDialog) {
        val pickerState = rememberTimePickerState(
            initialHour = hour,
            initialMinute = minute,
            is24Hour = is24Hour
        )
        AlertDialog(
            onDismissRequest = { showTimePickerDialog = false },
            containerColor = DarkSurface,
            title = { Text("اختيار توقيت التنبيه", fontWeight = FontWeight.Bold, color = TextPrimary) },
            text = {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    TimePicker(
                        state = pickerState,
                        colors = TimePickerDefaults.colors(
                            clockDialColor = DarkSurfaceVariant,
                            selectorColor = PrimaryCyan,
                            timeSelectorSelectedContainerColor = PrimaryCyan.copy(alpha = 0.25f),
                            timeSelectorSelectedContentColor = PrimaryCyan,
                            timeSelectorUnselectedContainerColor = DarkSurfaceVariant,
                            timeSelectorUnselectedContentColor = TextPrimary
                        )
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        hour = pickerState.hour
                        minute = pickerState.minute
                        showTimePickerDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryCyan)
                ) {
                    Text("تأكيد", color = DarkBackground, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showTimePickerDialog = false }) {
                    Text("إلغاء", color = TextSecondary)
                }
            }
        )
    }
}
