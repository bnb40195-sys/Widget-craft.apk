package com.example.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Air
import androidx.compose.material.icons.filled.AutoStories
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.FormatQuote
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Thermostat
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material.icons.filled.WbSunny
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import com.example.data.model.OfflineDataProvider
import com.example.data.model.OfflineAyah
import com.example.data.model.OfflineHistoryEvent
import com.example.util.NumeralFormatter
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ElevatedButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.audio.AudioPlaybackManager
import com.example.data.model.WidgetConfig
import com.example.data.model.WidgetSize
import com.example.data.model.WidgetType
import com.example.device.CityLocation
import com.example.device.DeviceStats
import com.example.device.DeviceStatsManager
import com.example.device.IslamicTimeCalculator
import com.example.device.PrayerSchedule
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun WidgetPreviewCard(
    config: WidgetConfig,
    modifier: Modifier = Modifier,
    isInteractive: Boolean = true,
    onCounterIncrement: ((String) -> Unit)? = null,
    onClick: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val is24Hour = remember(context) {
        val prefs = context.getSharedPreferences("studio_prefs", android.content.Context.MODE_PRIVATE)
        prefs.getBoolean("is_24_hour_format", false)
    }
    var useArabicNumerals by remember {
        val prefs = context.getSharedPreferences("studio_prefs", android.content.Context.MODE_PRIVATE)
        mutableStateOf(prefs.getBoolean("use_arabic_numerals", true))
    }
    var liveStats by remember { mutableStateOf(DeviceStatsManager.getDeviceStats(context, is24Hour)) }
    var prayerSchedule by remember {
        mutableStateOf(
            IslamicTimeCalculator.calculatePrayerTimes(
                city = CityLocation(
                    name = config.cityName,
                    country = "",
                    latitude = config.cityLatitude,
                    longitude = config.cityLongitude,
                    timeZoneOffsetHours = config.cityTimeZone
                ),
                hijriOffsetDays = config.hijriDayOffset
            )
        )
    }

    // Live clock update every second
    LaunchedEffect(config.cityName, config.cityLatitude) {
        while (true) {
            delay(1000)
            val prefNow = context.getSharedPreferences("studio_prefs", android.content.Context.MODE_PRIVATE)
            val current24 = prefNow.getBoolean("is_24_hour_format", false)
            useArabicNumerals = prefNow.getBoolean("use_arabic_numerals", true)
            liveStats = DeviceStatsManager.getDeviceStats(context, current24)
            prayerSchedule = IslamicTimeCalculator.calculatePrayerTimes(
                city = CityLocation(
                    name = config.cityName,
                    country = "",
                    latitude = config.cityLatitude,
                    longitude = config.cityLongitude,
                    timeZoneOffsetHours = config.cityTimeZone
                ),
                hijriOffsetDays = config.hijriDayOffset
            )
        }
    }

    val primaryColor = Color(config.primaryColor())
    val secondaryColor = Color(config.secondaryColor())
    val textColor = Color(config.textColor())
    val cornerRadius = config.cornerRadiusDp.dp

    // Adaptive height based on widget type and size
    val cardHeight = when (config.type) {
        WidgetType.ANALOG_CLOCK -> 210.dp
        WidgetType.PRAYER_TIMES -> 220.dp
        WidgetType.ISLAMIC_CALENDAR_CARD -> 360.dp
        WidgetType.WEATHER_FORECAST_PRO -> 485.dp
        WidgetType.TV_QURAN_PLAYER -> 160.dp
        WidgetType.DAILY_QURAN_AYAH -> 210.dp
        WidgetType.TODAY_IN_HISTORY -> 210.dp
        else -> when (config.size) {
            WidgetSize.SMALL_2x2 -> 160.dp
            WidgetSize.WIDE_4x1 -> 110.dp
            WidgetSize.MEDIUM_4x2 -> 180.dp
            WidgetSize.LARGE_4x4 -> 280.dp
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(cardHeight)
            .shadow(elevation = 12.dp, shape = RoundedCornerShape(cornerRadius), spotColor = primaryColor)
            .clip(RoundedCornerShape(cornerRadius))
            .background(
                brush = Brush.linearGradient(
                    colors = listOf(primaryColor, secondaryColor)
                )
            )
            .border(
                width = 1.dp,
                color = Color.White.copy(alpha = 0.2f),
                shape = RoundedCornerShape(cornerRadius)
            )
            .clickable(enabled = onClick != null) { onClick?.invoke() }
            .testTag("widget_card_${config.id}")
    ) {
        if (!config.customBackgroundUri.isNullOrBlank()) {
            AsyncImage(
                model = config.customBackgroundUri,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.matchParentSize()
            )
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(Color.Black.copy(alpha = config.backgroundDimLevel.coerceIn(0f, 0.85f)))
            )
        }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Header Row: Title & Badges
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Text(
                        text = config.name,
                        color = textColor,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (config.isActiveOnLauncher) {
                        Surface(
                            color = Color(0xFF10B981).copy(alpha = 0.25f),
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.padding(end = 6.dp)
                        ) {
                            Text(
                                text = "على الشاشة 📌",
                                color = Color(0xFF34D399),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }

                    Surface(
                        color = Color.White.copy(alpha = 0.15f),
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(
                            text = "نشط",
                            color = textColor.copy(alpha = 0.9f),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Medium,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }
            }

            // Main Body Content depending on widget type
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentAlignment = Alignment.Center
            ) {
                when (config.type) {
                    WidgetType.ANALOG_CLOCK -> {
                        AnalogClockBody(config = config, textColor = textColor)
                    }
                    WidgetType.PRAYER_TIMES -> {
                        PrayerTimesBody(schedule = prayerSchedule, stats = liveStats, textColor = textColor)
                    }
                    WidgetType.ISLAMIC_CALENDAR_CARD -> {
                        IslamicCalendarCardBody(schedule = prayerSchedule, textColor = textColor)
                    }
                    WidgetType.WEATHER_FORECAST_PRO -> {
                        WeatherForecastProBody(config = config, textColor = textColor)
                    }
                    WidgetType.TV_QURAN_PLAYER -> {
                        TvQuranPlayerBody(config = config, textColor = textColor, isInteractive = isInteractive)
                    }
                    WidgetType.DAILY_QURAN_AYAH -> {
                        DailyQuranAyahBody(config = config, textColor = textColor, isInteractive = isInteractive, useArabicNumerals = useArabicNumerals)
                    }
                    WidgetType.TODAY_IN_HISTORY -> {
                        TodayInHistoryBody(config = config, textColor = textColor, isInteractive = isInteractive, useArabicNumerals = useArabicNumerals)
                    }
                    WidgetType.APP_SHORTCUTS -> {
                        AppShortcutsWidgetBody(textColor = textColor)
                    }
                    WidgetType.DIGITAL_CLOCK -> {
                        DigitalClockBody(config = config, stats = liveStats, textColor = textColor)
                    }
                    WidgetType.BATTERY_DEVICE -> {
                        BatteryDeviceBody(config = config, stats = liveStats, textColor = textColor)
                    }
                    WidgetType.QUICK_NOTES -> {
                        QuickNotesBody(config = config, textColor = textColor)
                    }
                    WidgetType.DAILY_QUOTE -> {
                        DailyQuoteBody(config = config, textColor = textColor)
                    }
                    WidgetType.HABIT_COUNTER -> {
                        HabitCounterBody(
                            config = config,
                            textColor = textColor,
                            isInteractive = isInteractive,
                            onIncrement = {
                                onCounterIncrement?.invoke(config.id)
                            }
                        )
                    }
                    WidgetType.CALENDAR_MINI -> {
                        MiniCalendarBody(stats = liveStats, textColor = textColor)
                    }
                    WidgetType.MINIMAL_STAT -> {
                        MinimalStatBody(config = config, textColor = textColor)
                    }
                }
            }

            // Footer Subtitle / Status / Metadata
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                val subText = when (config.type) {
                    WidgetType.ANALOG_CLOCK -> config.cityName
                    WidgetType.PRAYER_TIMES -> prayerSchedule.cityName
                    WidgetType.ISLAMIC_CALENDAR_CARD -> "${prayerSchedule.hijriYear} هـ • ${prayerSchedule.gregorianYear} م"
                    WidgetType.WEATHER_FORECAST_PRO -> "${config.cityName} • ${config.weatherCondition}"
                    WidgetType.TV_QURAN_PLAYER -> "www.tvquran.com • ${config.quranReciterName}"
                    WidgetType.DAILY_QURAN_AYAH -> "${config.quranAyahSurah} • آية ${NumeralFormatter.formatNumber(config.quranAyahNumber, useArabicNumerals)}"
                    WidgetType.TODAY_IN_HISTORY -> "${config.historyEventDate} • ${NumeralFormatter.format(config.historyEventYear, useArabicNumerals)}"
                    WidgetType.DIGITAL_CLOCK -> {
                        val datePart = if (config.showDate) "${liveStats.currentDayNameAr}، ${liveStats.currentDateAr}" else ""
                        val batPart = if (config.showBattery) " • ⚡ ${liveStats.batteryPct}%" else ""
                        "$datePart$batPart".ifEmpty { "الويدجت النشط" }
                    }
                    WidgetType.BATTERY_DEVICE -> "ذاكرة RAM: ${liveStats.freeRamMb} MB متاحة"
                    WidgetType.QUICK_NOTES -> "تحديث مستمر محلياً"
                    WidgetType.DAILY_QUOTE -> "— ${config.quoteAuthor}"
                    WidgetType.HABIT_COUNTER -> config.counterLabel
                    WidgetType.CALENDAR_MINI -> "الساعة: ${liveStats.currentTimeFormatted}"
                    WidgetType.APP_SHORTCUTS -> "إختصارات سريعة وتطبيقات"
                    WidgetType.MINIMAL_STAT -> config.tagline.ifEmpty { "WidgetCraft Studio" }
                }

                Text(
                    text = subText,
                    color = textColor.copy(alpha = 0.75f),
                    fontSize = 11.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                Text(
                    text = config.size.cells,
                    color = textColor.copy(alpha = 0.5f),
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
            }
        }
    }
}

// -------------------------------------------------------------
// 1. ANALOG CLOCK (الساعة رقاص / عقارب مثل ما في الصورة)
// -------------------------------------------------------------
@Composable
private fun AnalogClockBody(config: WidgetConfig, textColor: Color) {
    var calendar by remember { mutableStateOf(Calendar.getInstance()) }

    LaunchedEffect(Unit) {
        while (true) {
            delay(1000)
            calendar = Calendar.getInstance()
        }
    }

    val hours = calendar.get(Calendar.HOUR)
    val minutes = calendar.get(Calendar.MINUTE)
    val seconds = calendar.get(Calendar.SECOND)

    Box(
        modifier = Modifier
            .size(140.dp)
            .clip(CircleShape)
            .background(Color(0xFF171717))
            .border(2.dp, Color(0xFF333333), CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val center = Offset(size.width / 2f, size.height / 2f)
            val radius = size.minDimension / 2f - 10f

            // Draw 12 Tick Marks
            for (i in 0 until 60) {
                val isHourTick = i % 5 == 0
                val angle = Math.toRadians((i * 6.0) - 90.0)
                val tickLen = if (isHourTick) 10f else 4f
                val startDist = radius - tickLen
                val start = Offset(
                    x = (center.x + startDist * cos(angle)).toFloat(),
                    y = (center.y + startDist * sin(angle)).toFloat()
                )
                val end = Offset(
                    x = (center.x + radius * cos(angle)).toFloat(),
                    y = (center.y + radius * sin(angle)).toFloat()
                )
                drawLine(
                    color = if (isHourTick) Color.White else Color.Gray.copy(alpha = 0.6f),
                    start = start,
                    end = end,
                    strokeWidth = if (isHourTick) 2.5f else 1.2f,
                    cap = StrokeCap.Round
                )
            }

            // Draw Hour Hand
            val hourAngle = Math.toRadians(((hours % 12 + minutes / 60f) * 30.0) - 90.0)
            val hourLength = radius * 0.52f
            drawLine(
                color = Color.White,
                start = center,
                end = Offset(
                    x = (center.x + hourLength * cos(hourAngle)).toFloat(),
                    y = (center.y + hourLength * sin(hourAngle)).toFloat()
                ),
                strokeWidth = 4.5f,
                cap = StrokeCap.Round
            )

            // Draw Minute Hand
            val minuteAngle = Math.toRadians(((minutes + seconds / 60f) * 6.0) - 90.0)
            val minuteLength = radius * 0.76f
            drawLine(
                color = Color(0xFFF1F5F9),
                start = center,
                end = Offset(
                    x = (center.x + minuteLength * cos(minuteAngle)).toFloat(),
                    y = (center.y + minuteLength * sin(minuteAngle)).toFloat()
                ),
                strokeWidth = 3f,
                cap = StrokeCap.Round
            )

            // Draw Second Hand
            val secondAngle = Math.toRadians((seconds * 6.0) - 90.0)
            val secondLength = radius * 0.85f
            drawLine(
                color = Color(0xFFE2E8F0),
                start = center,
                end = Offset(
                    x = (center.x + secondLength * cos(secondAngle)).toFloat(),
                    y = (center.y + secondLength * sin(secondAngle)).toFloat()
                ),
                strokeWidth = 1.5f,
                cap = StrokeCap.Round
            )

            // Center Golden Pivot Pin (مثل ما في الصورة)
            drawCircle(
                color = Color(0xFFEAB308),
                radius = 5.5f,
                center = center
            )
            drawCircle(
                color = Color(0xFF1E293B),
                radius = 2.5f,
                center = center
            )
        }

        // Numerals and "ALG" Badge like user's image
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(top = 18.dp)
        ) {
            Text(
                text = "12",
                color = Color.White,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "ALG",
                color = Color.LightGray.copy(alpha = 0.85f),
                fontSize = 10.sp,
                fontWeight = FontWeight.Black
            )
        }
    }
}

// -------------------------------------------------------------
// 2. PRAYER TIMES GADGET (مواقيت الصلاة مثل ما في الصورة بالأعلى)
// -------------------------------------------------------------
@Composable
private fun PrayerTimesBody(schedule: PrayerSchedule, stats: DeviceStats, textColor: Color) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Top Row: Dates on left, Big Time on right
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column {
                Text(
                    text = "${schedule.dayNameArabic}، ${schedule.dateHijriFormatted}",
                    color = textColor.copy(alpha = 0.85f),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = schedule.dateGregorianFormatted,
                    color = textColor.copy(alpha = 0.65f),
                    fontSize = 11.sp
                )
            }

            Text(
                text = stats.currentTimeFormatted,
                color = textColor,
                fontSize = 32.sp,
                fontWeight = FontWeight.Light,
                fontFamily = FontFamily.SansSerif
            )
        }

        // Middle Row: Next Prayer countdown (Gold text) + Location
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = schedule.timeRemainingFormatted,
                color = Color(0xFFFDE047), // Glowing Gold
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold
            )

            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.LocationOn,
                    contentDescription = null,
                    tint = textColor.copy(alpha = 0.6f),
                    modifier = Modifier.size(13.dp)
                )
                Spacer(modifier = Modifier.width(3.dp))
                Text(
                    text = schedule.cityName,
                    color = textColor.copy(alpha = 0.75f),
                    fontSize = 11.sp
                )
            }
        }

        Spacer(modifier = Modifier.height(2.dp))

        // Bottom Row: All 6 Prayer Times (الفجر، الشروق، الظهر، العصر، المغرب، العشاء)
        val prayerSlots = listOf(
            Triple("الفجر", schedule.fajr, false),
            Triple("الشروق", schedule.shurooq, false),
            Triple("الظهر", schedule.dhuhr, schedule.currentPrayerActive == "الظهر"),
            Triple("العصر", schedule.asr, schedule.currentPrayerActive == "العصر"),
            Triple("المغرب", schedule.maghrib, schedule.nextPrayerName == "المغرب"),
            Triple("العشاء", schedule.isha, schedule.currentPrayerActive == "العشاء")
        )

        Surface(
            color = Color.Black.copy(alpha = 0.25f),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp, horizontal = 4.dp),
                horizontalArrangement = Arrangement.SpaceAround
            ) {
                prayerSlots.forEach { (name, time, isHighlighted) ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = name,
                            color = textColor.copy(alpha = 0.7f),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = time,
                            color = when {
                                name == "العصر" -> Color(0xFF4ADE80) // Green in screenshot
                                name == "المغرب" -> Color(0xFFFACC15) // Gold in screenshot
                                else -> textColor
                            },
                            fontSize = 12.sp,
                            fontWeight = if (isHighlighted) FontWeight.Black else FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

// -------------------------------------------------------------
// 3. ISLAMIC CALENDAR CARD (بطاقة التقويم والمواقيت الكبرى مثل أسفل يمين الصورة)
// -------------------------------------------------------------
@Composable
private fun IslamicCalendarCardBody(schedule: PrayerSchedule, textColor: Color) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Top Box: Islamic Day Calligraphy "الأحد" with side years
        Surface(
            color = Color.White.copy(alpha = 0.08f),
            shape = RoundedCornerShape(12.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.15f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${schedule.gregorianYear}",
                    color = textColor.copy(alpha = 0.5f),
                    fontSize = 11.sp
                )
                Text(
                    text = schedule.dayNameArabic,
                    color = Color.White,
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Black,
                    fontFamily = FontFamily.Serif
                )
                Text(
                    text = "${schedule.hijriYear}",
                    color = textColor.copy(alpha = 0.5f),
                    fontSize = 11.sp
                )
            }
        }

        // Middle Row: Months (جمادى الأولى / أكتوبر) and Day Numbers (13 / 25)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            // Gregorian Day
            Surface(
                color = Color.White.copy(alpha = 0.08f),
                shape = RoundedCornerShape(12.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.15f)),
                modifier = Modifier.weight(1f)
            ) {
                Column(
                    modifier = Modifier.padding(8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = schedule.gregorianMonthNameArabic,
                        color = textColor.copy(alpha = 0.65f),
                        fontSize = 11.sp
                    )
                    Text(
                        text = "${schedule.gregorianDay}",
                        color = Color.White,
                        fontSize = 32.sp,
                        fontWeight = FontWeight.Black
                    )
                }
            }

            // Hijri Day
            Surface(
                color = Color.White.copy(alpha = 0.08f),
                shape = RoundedCornerShape(12.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = 0.15f)),
                modifier = Modifier.weight(1f)
            ) {
                Column(
                    modifier = Modifier.padding(8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = schedule.hijriMonthNameArabic,
                        color = textColor.copy(alpha = 0.65f),
                        fontSize = 11.sp
                    )
                    Text(
                        text = "${schedule.hijriDay}",
                        color = Color.White,
                        fontSize = 32.sp,
                        fontWeight = FontWeight.Black
                    )
                }
            }
        }

        // Bottom 6-Cell Prayer Grid (الفجر، الشمس، الظهر | العصر، المغرب، العشاء)
        val gridRows = listOf(
            listOf(Triple("الظهر", schedule.dhuhr, false), Triple("الشمس", schedule.shurooq, false), Triple("الفجر", schedule.fajr, false)),
            listOf(Triple("العشاء", schedule.isha, false), Triple("المغرب", schedule.maghrib, true), Triple("العصر", schedule.asr, true))
        )

        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            gridRows.forEach { rowSlots ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    rowSlots.forEach { (name, time, isHighlighted) ->
                        Surface(
                            color = Color.Black.copy(alpha = 0.35f),
                            shape = RoundedCornerShape(8.dp),
                            border = androidx.compose.foundation.BorderStroke(
                                1.dp,
                                if (isHighlighted) Color(0xFFFACC15).copy(alpha = 0.3f) else Color.White.copy(alpha = 0.08f)
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .padding(vertical = 2.dp)
                        ) {
                            Column(
                                modifier = Modifier.padding(vertical = 4.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = name,
                                    color = textColor.copy(alpha = 0.7f),
                                    fontSize = 10.sp
                                )
                                Text(
                                    text = time,
                                    color = if (isHighlighted) Color(0xFFFACC15) else Color.White,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

// -------------------------------------------------------------
// 4. DAILY WEATHER FORECAST WIDGET (ويدجت الطقس اليومي - مطابق للصورة 4 بدون ذوات أرواح)
// -------------------------------------------------------------
private data class WeatherHourSlot(val timeLabel: String, val temp: Int, val code: Int)
private data class WeatherDaySlot(val dayLabel: String, val high: Int, val low: Int, val code: Int, val isToday: Boolean = false)
private data class WeatherForecastState(
    val currentTemp: Int,
    val feelsLike: Int,
    val conditionLabel: String,
    val windKmh: Int,
    val outlookText: String,
    val hourly: List<WeatherHourSlot>,
    val daily: List<WeatherDaySlot>
)

private fun weatherCodeLabelAr(code: Int): String = when (code) {
    0 -> "صافٍ"
    1, 2 -> "غائم جزئياً"
    3 -> "غائم غالباً"
    45, 48 -> "ضباب"
    51, 53, 55, 61, 63, 65, 80, 81, 82 -> "ممطر"
    71, 73, 75 -> "مثلج"
    95, 96, 99 -> "عاصف"
    else -> "غائم غالباً"
}

private fun dayNameArabicFromOffset(offset: Int): String {
    val cal = Calendar.getInstance()
    cal.add(Calendar.DAY_OF_YEAR, offset)
    return when (cal.get(Calendar.DAY_OF_WEEK)) {
        Calendar.SATURDAY -> "السبت"
        Calendar.SUNDAY -> "الأحد"
        Calendar.MONDAY -> "الاثنين"
        Calendar.TUESDAY -> "الثلاثاء"
        Calendar.WEDNESDAY -> "الأربعاء"
        Calendar.THURSDAY -> "الخميس"
        Calendar.FRIDAY -> "الجمعة"
        else -> "اليوم"
    }
}

@Composable
private fun WeatherCodeVectorIcon(code: Int, isNight: Boolean = false, sizeDp: androidx.compose.ui.unit.Dp = 20.dp) {
    when {
        code == 0 -> Icon(
            imageVector = if (isNight) Icons.Default.NightsStay else Icons.Default.WbSunny,
            contentDescription = null,
            tint = Color(0xFFFACC15),
            modifier = Modifier.size(sizeDp)
        )
        code in listOf(1, 2) -> Box(modifier = Modifier.size(sizeDp), contentAlignment = Alignment.Center) {
            Icon(
                imageVector = if (isNight) Icons.Default.NightsStay else Icons.Default.WbSunny,
                contentDescription = null,
                tint = if (isNight) Color(0xFF60A5FA) else Color(0xFFFACC15),
                modifier = Modifier
                    .size(sizeDp * 0.65f)
                    .align(Alignment.TopStart)
            )
            Icon(
                imageVector = Icons.Default.Cloud,
                contentDescription = null,
                tint = Color(0xFFE5E7EB),
                modifier = Modifier
                    .size(sizeDp * 0.8f)
                    .align(Alignment.BottomEnd)
            )
        }
        else -> Icon(
            imageVector = Icons.Default.Cloud,
            contentDescription = null,
            tint = Color(0xFFD1D5DB),
            modifier = Modifier.size(sizeDp)
        )
    }
}

@Composable
private fun WeatherForecastProBody(config: WidgetConfig, textColor: Color) {
    val cityShort = remember(config.cityName) {
        config.cityName.substringBefore(" (").ifBlank { "وهران" }
    }
    var state by remember(config.cityLatitude, config.cityLongitude, config.temperatureCelsius, config.weatherCondition) {
        mutableStateOf(
            WeatherForecastState(
                currentTemp = config.temperatureCelsius,
                feelsLike = config.temperatureCelsius,
                conditionLabel = config.weatherCondition.ifBlank { "غائم غالباً" },
                windKmh = 28,
                outlookText = "من المتوقع أن تنخفض درجة الحرارة خلال الأيام الـ 3 المقبلة.",
                hourly = listOf(
                    WeatherHourSlot("10 م", 18, 2),
                    WeatherHourSlot("11 م", 18, 3),
                    WeatherHourSlot("12 ص", 18, 3),
                    WeatherHourSlot("1 ص", 18, 3),
                    WeatherHourSlot("2 ص", 18, 3),
                    WeatherHourSlot("3 ص", 18, 3)
                ),
                daily = listOf(
                    WeatherDaySlot(dayNameArabicFromOffset(0), 22, 12, 2, isToday = true),
                    WeatherDaySlot(dayNameArabicFromOffset(1), 19, 17, 3),
                    WeatherDaySlot(dayNameArabicFromOffset(2), 18, 13, 0),
                    WeatherDaySlot(dayNameArabicFromOffset(3), 18, 10, 0),
                    WeatherDaySlot(dayNameArabicFromOffset(4), 19, 9, 1),
                    WeatherDaySlot(dayNameArabicFromOffset(5), 19, 9, 3)
                )
            )
        )
    }

    LaunchedEffect(config.cityLatitude, config.cityLongitude) {
        val fetched = withContext(Dispatchers.IO) {
            runCatching {
                val urlStr = "https://api.open-meteo.com/v1/forecast?latitude=${config.cityLatitude}&longitude=${config.cityLongitude}" +
                    "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m" +
                    "&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min" +
                    "&timezone=auto&forecast_days=6"
                val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 3500
                    readTimeout = 3500
                }
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                conn.disconnect()
                val root = JSONObject(body)
                val cur = root.getJSONObject("current")
                val curTemp = cur.optDouble("temperature_2m", 17.0).toInt()
                val feels = cur.optDouble("apparent_temperature", curTemp.toDouble()).toInt()
                val curCode = cur.optInt("weather_code", 3)
                val wind = cur.optDouble("wind_speed_10m", 18.0).toInt()

                val hourlyObj = root.getJSONObject("hourly")
                val hTimes = hourlyObj.getJSONArray("time")
                val hTemps = hourlyObj.getJSONArray("temperature_2m")
                val hCodes = hourlyObj.getJSONArray("weather_code")
                val currentHour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY).coerceIn(0, 17)
                val hourSlots = (0 until 6).mapNotNull { idx ->
                    val pos = currentHour + idx
                    if (pos < hTimes.length()) {
                        val rawTime = hTimes.optString(pos, "")
                        val hh = rawTime.substringAfter("T", "12:00").substringBefore(":").toIntOrNull() ?: 12
                        val label = when {
                            hh == 0 -> "12 ص"
                            hh < 12 -> "$hh ص"
                            hh == 12 -> "12 م"
                            else -> "${hh - 12} م"
                        }
                        WeatherHourSlot(label, hTemps.optDouble(pos, 18.0).toInt(), hCodes.optInt(pos, 3))
                    } else null
                }

                val dailyObj = root.getJSONObject("daily")
                val dCodes = dailyObj.getJSONArray("weather_code")
                val dMax = dailyObj.getJSONArray("temperature_2m_max")
                val dMin = dailyObj.getJSONArray("temperature_2m_min")
                val daySlots = (0 until minOf(6, dMax.length())).map { idx ->
                    WeatherDaySlot(
                        dayLabel = dayNameArabicFromOffset(idx),
                        high = dMax.optDouble(idx, 20.0).toInt(),
                        low = dMin.optDouble(idx, 12.0).toInt(),
                        code = dCodes.optInt(idx, 2),
                        isToday = idx == 0
                    )
                }

                val trendMsg = if (daySlots.size >= 3 && daySlots[2].high < daySlots[0].high) {
                    "من المتوقع أن تنخفض درجة الحرارة خلال الأيام الـ 3 المقبلة."
                } else {
                    "أجواء مستقرة ومعتدلة في $cityShort خلال الأيام القادمة."
                }

                WeatherForecastState(
                    currentTemp = curTemp,
                    feelsLike = feels,
                    conditionLabel = weatherCodeLabelAr(curCode),
                    windKmh = wind,
                    outlookText = trendMsg,
                    hourly = hourSlots.ifEmpty { state.hourly },
                    daily = daySlots.ifEmpty { state.daily }
                )
            }.getOrNull()
        }
        if (fetched != null) {
            state = fetched
        }
    }

    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .testTag("widget_weather_forecast_pro"),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Top bar: الطقس + ⋮
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "الطقس",
                    color = Color.White,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold
                )
                Icon(
                    imageVector = Icons.Default.MoreVert,
                    contentDescription = "خيارات الطقس",
                    tint = Color(0xFF9CA3AF),
                    modifier = Modifier.size(18.dp)
                )
            }

            // Main Weather Card with scenic night mountains (NO living creatures)
            Surface(
                color = Color(0xFF282B32),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    // Bottom scenic night sky & mountain landscape (100% geometric/natural, no animals)
                    Canvas(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(105.dp)
                            .align(Alignment.BottomCenter)
                    ) {
                        drawRect(
                            brush = Brush.verticalGradient(
                                listOf(Color.Transparent, Color(0xFF151C2E), Color(0xFF112236))
                            )
                        )
                        // Subtle glowing stars
                        val stars = listOf(
                            Offset(size.width * 0.14f, size.height * 0.25f),
                            Offset(size.width * 0.34f, size.height * 0.15f),
                            Offset(size.width * 0.52f, size.height * 0.22f),
                            Offset(size.width * 0.72f, size.height * 0.14f),
                            Offset(size.width * 0.88f, size.height * 0.28f)
                        )
                        stars.forEach { pt ->
                            drawCircle(color = Color(0xFFFDE68A).copy(alpha = 0.55f), radius = 2.2f, center = pt)
                        }
                        // Distant mountain ridge
                        val backRidge = Path().apply {
                            moveTo(0f, size.height)
                            lineTo(0f, size.height * 0.65f)
                            lineTo(size.width * 0.18f, size.height * 0.42f)
                            lineTo(size.width * 0.38f, size.height * 0.60f)
                            lineTo(size.width * 0.60f, size.height * 0.38f)
                            lineTo(size.width * 0.82f, size.height * 0.58f)
                            lineTo(size.width, size.height * 0.45f)
                            lineTo(size.width, size.height)
                            close()
                        }
                        drawPath(backRidge, color = Color(0xFF1E3256).copy(alpha = 0.75f))

                        // Foreground dark hills
                        val frontHills = Path().apply {
                            moveTo(0f, size.height)
                            lineTo(0f, size.height * 0.76f)
                            quadraticTo(size.width * 0.25f, size.height * 0.62f, size.width * 0.5f, size.height * 0.78f)
                            quadraticTo(size.width * 0.78f, size.height * 0.90f, size.width, size.height * 0.72f)
                            lineTo(size.width, size.height)
                            close()
                        }
                        drawPath(frontHills, color = Color(0xFF0F2634))
                    }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        // Current Temp Row ("الآن 17°" & "غائم غالباً / الحرارة المحسوسة")
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(horizontalAlignment = Alignment.Start) {
                                Text(
                                    text = "الآن",
                                    color = Color(0xFFD1D5DB),
                                    fontSize = 11.sp
                                )
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = "${state.currentTemp}°",
                                        color = Color.White,
                                        fontSize = 36.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    WeatherCodeVectorIcon(code = 2, isNight = true, sizeDp = 28.dp)
                                }
                            }

                            Column(horizontalAlignment = Alignment.End) {
                                Text(
                                    text = state.conditionLabel,
                                    color = Color(0xFFF3F4F6),
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    text = "الحرارة المحسوسة: ${state.feelsLike}°",
                                    color = Color(0xFF9CA3AF),
                                    fontSize = 11.sp
                                )
                            }
                        }

                        // Wind Alert Pill
                        Surface(
                            color = Color(0xFF393C44),
                            shape = RoundedCornerShape(50),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Surface(
                                        shape = CircleShape,
                                        color = Color(0xFFF2B8B5),
                                        modifier = Modifier.size(22.dp)
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(
                                                imageVector = Icons.Default.Air,
                                                contentDescription = null,
                                                tint = Color(0xFF601410),
                                                modifier = Modifier.size(13.dp)
                                            )
                                        }
                                    }
                                    Text(
                                        text = "تحذير من الرياح • $cityShort (${state.windKmh} كم/س)",
                                        color = Color(0xFFF3F4F6),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Medium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.KeyboardArrowLeft,
                                    contentDescription = null,
                                    tint = Color(0xFFD1D5DB),
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }

                        // Hourly Forecast Strip
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 4.dp, bottom = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            state.hourly.forEachIndexed { idx, slot ->
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = "${slot.temp}°",
                                        color = Color.White,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    WeatherCodeVectorIcon(code = slot.code, isNight = idx == 0, sizeDp = 20.dp)
                                    Text(
                                        text = slot.timeLabel,
                                        color = Color(0xFFE5E7EB),
                                        fontSize = 10.sp
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Temperature-Drop Outlook Banner
            Surface(
                color = Color(0xFF282B32),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.TrendingDown,
                        contentDescription = null,
                        tint = Color(0xFF9CA3AF),
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = state.outlookText,
                        color = Color(0xFFF3F4F6),
                        fontSize = 11.sp,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Bottom 6-Day Forecast Cards Row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                state.daily.forEach { day ->
                    Surface(
                        color = Color(0xFF282B32),
                        shape = RoundedCornerShape(14.dp),
                        border = if (day.isToday) BorderStroke(1.2.dp, Color(0xFFD1D5DB)) else null,
                        modifier = Modifier.width(62.dp)
                    ) {
                        Column(
                            modifier = Modifier.padding(vertical = 8.dp, horizontal = 4.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Text(
                                text = day.dayLabel,
                                color = Color(0xFFE5E7EB),
                                fontSize = 10.sp,
                                fontWeight = if (day.isToday) FontWeight.Bold else FontWeight.Medium,
                                maxLines = 1
                            )
                            WeatherCodeVectorIcon(code = day.code, isNight = day.isToday, sizeDp = 18.dp)
                            Text(
                                text = "${day.high}°/${day.low}°",
                                color = Color(0xFFD1D5DB),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            }
        }
    }
}

// -------------------------------------------------------------
// 5. TVQURAN HORIZONTAL PLAYER WIDGET (ويدجت tvQuran الأفقي - مطابق للصورة 3)
// -------------------------------------------------------------
@Composable
private fun TvQuranPlayerBody(config: WidgetConfig, textColor: Color, isInteractive: Boolean) {
    val context = LocalContext.current
    val isPlaying by AudioPlaybackManager.isPlaying.collectAsState()
    val isRepeat by AudioPlaybackManager.isRepeatEnabled.collectAsState()
    val trackTitle by AudioPlaybackManager.currentTrackTitle.collectAsState()
    val reciter by AudioPlaybackManager.currentReciter.collectAsState()
    var isFavorite by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("widget_tvquran_player"),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Horizontal Frosted Silver-Grey Bar matching Image 3 (Forced LTR icon order)
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Surface(
                color = Color(0xFFD5D7DC),
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.55f)),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(74.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Favorite Star (☆ / ★)
                    IconButton(
                        onClick = {
                            if (isInteractive) {
                                isFavorite = !isFavorite
                                Toast.makeText(
                                    context,
                                    if (isFavorite) "تمت الإضافة للمفضلة ★" else "تمت الإزالة من المفضلة",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        },
                        modifier = Modifier
                            .size(38.dp)
                            .testTag("btn_tvquran_favorite")
                    ) {
                        Icon(
                            imageVector = if (isFavorite) Icons.Default.Star else Icons.Default.StarBorder,
                            contentDescription = "المفضلة",
                            tint = if (isFavorite) Color(0xFFF59E0B) else Color.White,
                            modifier = Modifier.size(24.dp)
                        )
                    }

                    // Previous (⏮)
                    IconButton(
                        onClick = {
                            if (isInteractive) {
                                AudioPlaybackManager.playPreviousSurah(context)
                            }
                        },
                        modifier = Modifier
                            .size(38.dp)
                            .testTag("btn_tvquran_prev")
                    ) {
                        Icon(
                            imageVector = Icons.Default.SkipPrevious,
                            contentDescription = "السورة السابقة",
                            tint = Color.White,
                            modifier = Modifier.size(26.dp)
                        )
                    }

                    // Play / Pause (▶ / ⏸)
                    IconButton(
                        onClick = {
                            if (isInteractive) {
                                AudioPlaybackManager.togglePlayPause(context)
                            }
                        },
                        modifier = Modifier
                            .size(44.dp)
                            .testTag("btn_quran_play_toggle")
                    ) {
                        Icon(
                            imageVector = if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                            contentDescription = if (isPlaying) "إيقاف مؤقت" else "تشغيل",
                            tint = Color.White,
                            modifier = Modifier.size(30.dp)
                        )
                    }

                    // Next (⏭)
                    IconButton(
                        onClick = {
                            if (isInteractive) {
                                AudioPlaybackManager.playNextSurah(context)
                            }
                        },
                        modifier = Modifier
                            .size(38.dp)
                            .testTag("btn_tvquran_next")
                    ) {
                        Icon(
                            imageVector = Icons.Default.SkipNext,
                            contentDescription = "السورة التالية",
                            tint = Color.White,
                            modifier = Modifier.size(26.dp)
                        )
                    }

                    // Repeat (🔁)
                    IconButton(
                        onClick = {
                            if (isInteractive) {
                                val nowLoop = AudioPlaybackManager.toggleRepeat()
                                Toast.makeText(
                                    context,
                                    if (nowLoop) "التكرار مفعل 🔁" else "تم إيقاف التكرار",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        },
                        modifier = Modifier
                            .size(38.dp)
                            .testTag("btn_tvquran_repeat")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Repeat,
                            contentDescription = "تكرار التلاوة",
                            tint = if (isRepeat) Color.White else Color.White.copy(alpha = 0.45f),
                            modifier = Modifier.size(23.dp)
                        )
                    }

                    // Rounded White tvQuran Badge on the right (matching Image 3)
                    Surface(
                        color = Color.White,
                        shape = RoundedCornerShape(12.dp),
                        shadowElevation = 2.dp,
                        modifier = Modifier.size(width = 62.dp, height = 52.dp)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(horizontal = 3.dp, vertical = 4.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = buildAnnotatedString {
                                    withStyle(SpanStyle(color = Color(0xFFEA580C), fontWeight = FontWeight.Black)) {
                                        append("tv")
                                    }
                                    withStyle(SpanStyle(color = Color(0xFF2563EB), fontWeight = FontWeight.Black)) {
                                        append("Q")
                                    }
                                    withStyle(SpanStyle(color = Color(0xFF111827), fontWeight = FontWeight.ExtraBold)) {
                                        append("uran")
                                    }
                                },
                                fontSize = 11.sp,
                                maxLines = 1
                            )
                            Text(
                                text = "www.tvquran.com",
                                color = Color(0xFF1E3A8A),
                                fontSize = 5.5.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = if (isPlaying) "$trackTitle • $reciter" else "${config.quranSurahName} • ${config.quranReciterName}",
                color = textColor.copy(alpha = 0.9f),
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            Text(
                text = if (isPlaying) "جاري التلاوة" else "جاهز",
                color = if (isPlaying) Color(0xFF34D399) else textColor.copy(alpha = 0.65f),
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

// -------------------------------------------------------------
// 5B. DAILY QURAN AYAH WIDGET (آية قرآنية يومية - كل يوم آية)
// -------------------------------------------------------------
@Composable
private fun DailyQuranAyahBody(
    config: WidgetConfig,
    textColor: Color,
    isInteractive: Boolean,
    useArabicNumerals: Boolean
) {
    val context = LocalContext.current
    var currentAyahIndex by remember { mutableIntStateOf(0) }
    val ayahs = OfflineDataProvider.dailyAyahs
    val currentAyah = remember(currentAyahIndex, config) {
        if (currentAyahIndex == 0) {
            OfflineAyah(
                ayahText = config.quranAyahText,
                surahName = config.quranAyahSurah,
                ayahNumber = config.quranAyahNumber,
                themeNote = "نفحات إيمانية مباركة"
            )
        } else {
            ayahs[(currentAyahIndex - 1) % ayahs.size]
        }
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Top Header: Quran Icon + "آية اليوم المباركة" + Surah & Ayah Number
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.MenuBook,
                    contentDescription = null,
                    tint = Color(0xFF34D399),
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                    text = "آية اليوم المباركة",
                    color = Color(0xFF34D399),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            Surface(
                color = Color.White.copy(alpha = 0.12f),
                shape = RoundedCornerShape(8.dp)
            ) {
                Text(
                    text = "${currentAyah.surahName} : ${NumeralFormatter.formatNumber(currentAyah.ayahNumber, useArabicNumerals)}",
                    color = textColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                )
            }
        }

        // Center Box: Ayah Calligraphy Card
        Surface(
            color = Color.Black.copy(alpha = 0.28f),
            shape = RoundedCornerShape(12.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.35f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "« ${currentAyah.ayahText} »",
                    color = Color(0xFFF1F5F9),
                    fontSize = 14.sp,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.SemiBold,
                    lineHeight = 22.sp,
                    textAlign = TextAlign.Center,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        // Bottom Action Bar: Copy + Next Ayah Toggle
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = currentAyah.themeNote,
                color = textColor.copy(alpha = 0.7f),
                fontSize = 10.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )

            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                // Copy Ayah
                IconButton(
                    onClick = {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        val clip = ClipData.newPlainText("Quran Ayah", "« ${currentAyah.ayahText} » [${currentAyah.surahName} - آية ${currentAyah.ayahNumber}]")
                        cm.setPrimaryClip(clip)
                        Toast.makeText(context, "تم نسخ الآية الكريمة للحافظة 📋", Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.size(30.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.ContentCopy,
                        contentDescription = "نسخ الآية",
                        tint = textColor.copy(alpha = 0.8f),
                        modifier = Modifier.size(15.dp)
                    )
                }

                // Next Ayah
                if (isInteractive) {
                    IconButton(
                        onClick = {
                            currentAyahIndex = (currentAyahIndex + 1) % (ayahs.size + 1)
                        },
                        modifier = Modifier.size(30.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.SkipNext,
                            contentDescription = "الآية التالية",
                            tint = Color(0xFF34D399),
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}

// -------------------------------------------------------------
// 5C. TODAY IN HISTORY WIDGET (حدث اليوم - تاريخ وإسلاميات)
// -------------------------------------------------------------
@Composable
private fun TodayInHistoryBody(
    config: WidgetConfig,
    textColor: Color,
    isInteractive: Boolean,
    useArabicNumerals: Boolean
) {
    val context = LocalContext.current
    var currentEventIndex by remember { mutableIntStateOf(0) }
    val events = OfflineDataProvider.historicalEvents
    val currentEvent = remember(currentEventIndex, config) {
        if (currentEventIndex == 0) {
            OfflineHistoryEvent(
                title = config.historyEventTitle,
                date = config.historyEventDate,
                year = config.historyEventYear,
                description = config.historyEventDescription,
                category = "حدث تاريخي إسلامي"
            )
        } else {
            events[(currentEventIndex - 1) % events.size]
        }
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Top Header: History Icon + "حدث في مثل هذا اليوم" + Date Badge
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.History,
                    contentDescription = null,
                    tint = Color(0xFFFBBF24),
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                    text = "حدث في مثل هذا اليوم",
                    color = Color(0xFFFBBF24),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            Surface(
                color = Color(0xFFF59E0B).copy(alpha = 0.2f),
                shape = RoundedCornerShape(8.dp)
            ) {
                Text(
                    text = "${currentEvent.date} (${NumeralFormatter.format(currentEvent.year, useArabicNumerals)})",
                    color = Color(0xFFFDE68A),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                )
            }
        }

        // Center Box: Event Title & Description
        Surface(
            color = Color.Black.copy(alpha = 0.28f),
            shape = RoundedCornerShape(12.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFF59E0B).copy(alpha = 0.35f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = currentEvent.title,
                    color = Color.White,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = currentEvent.description,
                    color = textColor.copy(alpha = 0.88f),
                    fontSize = 11.sp,
                    lineHeight = 16.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        // Bottom Action Bar: Category + Next Event Toggle
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = currentEvent.category,
                color = textColor.copy(alpha = 0.65f),
                fontSize = 10.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )

            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                // Copy Event
                IconButton(
                    onClick = {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        val clip = ClipData.newPlainText("History Event", "${currentEvent.title} (${currentEvent.date} - ${currentEvent.year}):\n${currentEvent.description}")
                        cm.setPrimaryClip(clip)
                        Toast.makeText(context, "تم نسخ الحدث التاريخي للحافظة 📋", Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.size(30.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.ContentCopy,
                        contentDescription = "نسخ الحدث",
                        tint = textColor.copy(alpha = 0.8f),
                        modifier = Modifier.size(15.dp)
                    )
                }

                // Next Event
                if (isInteractive) {
                    IconButton(
                        onClick = {
                            currentEventIndex = (currentEventIndex + 1) % (events.size + 1)
                        },
                        modifier = Modifier.size(30.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.SkipNext,
                            contentDescription = "الحدث التالي",
                            tint = Color(0xFFFBBF24),
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}

// -------------------------------------------------------------
// Existing Bodies: Digital Clock, Battery, Notes, Quote, Counter, Mini Calendar, Minimal
// -------------------------------------------------------------
@Composable
private fun DigitalClockBody(config: WidgetConfig, stats: DeviceStats, textColor: Color) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Start
    ) {
        Text(
            text = stats.currentTimeFormatted,
            color = textColor,
            fontSize = if (config.size == WidgetSize.SMALL_2x2) 34.sp else 44.sp,
            fontWeight = FontWeight.ExtraBold,
            fontFamily = FontFamily.SansSerif,
            letterSpacing = (-1).sp
        )

        if (config.showSeconds) {
            Spacer(modifier = Modifier.width(6.dp))
            Column {
                Text(
                    text = stats.currentSeconds,
                    color = textColor.copy(alpha = 0.8f),
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (stats.isAm) "AM" else "PM",
                    color = textColor.copy(alpha = 0.6f),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }
    }
}

@Composable
private fun BatteryDeviceBody(config: WidgetConfig, stats: DeviceStats, textColor: Color) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.Center
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.Bolt,
                    contentDescription = "Battery",
                    tint = if (stats.isCharging) Color(0xFF34D399) else textColor,
                    modifier = Modifier.size(28.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = "${stats.batteryPct}%",
                    color = textColor,
                    fontSize = 32.sp,
                    fontWeight = FontWeight.Bold
                )
                if (stats.isCharging) {
                    Text(
                        text = " (يشحن)",
                        color = Color(0xFF34D399),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }

            Text(
                text = "صحة: ${stats.batteryHealth}",
                color = textColor.copy(alpha = 0.8f),
                fontSize = 12.sp
            )
        }

        Spacer(modifier = Modifier.height(8.dp))

        val animatedProgress by animateFloatAsState(targetValue = stats.batteryPct / 100f, label = "battery")
        LinearProgressIndicator(
            progress = { animatedProgress },
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .clip(RoundedCornerShape(4.dp)),
            color = if (stats.batteryPct > 20) Color(0xFF10B981) else Color(0xFFEF4444),
            trackColor = Color.White.copy(alpha = 0.2f),
        )

        Spacer(modifier = Modifier.height(6.dp))

        Text(
            text = "المساحة المتاحة: ${stats.availableStorageGb} GB من ${stats.totalStorageGb} GB",
            color = textColor.copy(alpha = 0.7f),
            fontSize = 11.sp
        )
    }
}

@Composable
private fun QuickNotesBody(config: WidgetConfig, textColor: Color) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = config.noteContent,
            color = textColor,
            fontSize = 14.sp,
            lineHeight = 20.sp,
            fontWeight = FontWeight.Medium,
            maxLines = if (config.size == WidgetSize.LARGE_4x4) 8 else 3,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun DailyQuoteBody(config: WidgetConfig, textColor: Color) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = Icons.Default.FormatQuote,
            contentDescription = null,
            tint = textColor.copy(alpha = 0.6f),
            modifier = Modifier
                .size(32.dp)
                .padding(end = 8.dp)
        )
        Text(
            text = "«${config.quoteArabic}»",
            color = textColor,
            fontSize = 15.sp,
            fontWeight = FontWeight.SemiBold,
            lineHeight = 22.sp,
            maxLines = 3,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun HabitCounterBody(
    config: WidgetConfig,
    textColor: Color,
    isInteractive: Boolean,
    onIncrement: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column {
            Text(
                text = "${config.counterValue}",
                color = textColor,
                fontSize = 42.sp,
                fontWeight = FontWeight.Black
            )
            Text(
                text = config.counterLabel,
                color = textColor.copy(alpha = 0.8f),
                fontSize = 13.sp
            )
        }

        if (isInteractive) {
            ElevatedButton(
                onClick = onIncrement,
                shape = CircleShape,
                colors = ButtonDefaults.elevatedButtonColors(
                    containerColor = Color.White.copy(alpha = 0.25f),
                    contentColor = textColor
                ),
                modifier = Modifier
                    .size(54.dp)
                    .testTag("btn_increment_${config.id}")
            ) {
                Icon(
                    imageVector = Icons.Default.Add,
                    contentDescription = "Increment",
                    modifier = Modifier.size(24.dp)
                )
            }
        }
    }
}

@Composable
private fun MiniCalendarBody(stats: DeviceStats, textColor: Color) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column {
            Text(
                text = stats.currentDayNameAr,
                color = textColor,
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = stats.currentDateAr,
                color = textColor.copy(alpha = 0.85f),
                fontSize = 15.sp
            )
        }

        Surface(
            color = Color.White.copy(alpha = 0.15f),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.padding(4.dp)
        ) {
            Column(
                modifier = Modifier.padding(10.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Icon(
                    imageVector = Icons.Default.DateRange,
                    contentDescription = null,
                    tint = textColor,
                    modifier = Modifier.size(24.dp)
                )
                Text(
                    text = "اليوم",
                    color = textColor,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

@Composable
private fun MinimalStatBody(config: WidgetConfig, textColor: Color) {
    Column {
        Text(
            text = config.noteContent,
            color = textColor,
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun AppShortcutsWidgetBody(textColor: Color) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 4.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
    ) {
        val sampleShortcuts = listOf(
            Triple("واتساب", Color(0xFF25D366), false),
            Triple("يوتيوب", Color(0xFFFF0000), false),
            Triple("واتساب 2", Color(0xFF10B981), true),
            Triple("تليجرام", Color(0xFF2AABEE), false)
        )

        sampleShortcuts.forEach { (name, color, isDual) ->
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Box(contentAlignment = Alignment.TopEnd) {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = color.copy(alpha = 0.25f),
                        border = androidx.compose.foundation.BorderStroke(1.5.dp, color),
                        modifier = Modifier.size(40.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(
                                text = name.take(1),
                                color = color,
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Black
                            )
                        }
                    }

                    if (isDual) {
                        Surface(
                            shape = CircleShape,
                            color = Color(0xFF10B981),
                            modifier = Modifier.size(12.dp)
                        ) {}
                    }
                }

                Text(
                    text = name,
                    color = textColor,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1
                )
            }
        }
    }
}
