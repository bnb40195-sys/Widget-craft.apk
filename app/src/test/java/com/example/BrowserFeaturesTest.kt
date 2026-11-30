package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.data.ai.PlaceholderBrowserAiRepository
import com.example.data.browser.BrowserLanguage
import com.example.data.browser.BrowserSearchEngine
import com.example.data.browser.BrowserSettingsConfig
import com.example.data.browser.BrowserStorageManager
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class BrowserFeaturesTest {

    @Test
    fun `browser storage persists bookmarks history downloads zoom and language settings`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val storage = BrowserStorageManager(context)

        // Settings, Language & Zoom
        val updatedSettings = BrowserSettingsConfig(
            language = BrowserLanguage.ENGLISH,
            defaultEngine = BrowserSearchEngine.BING,
            javaScriptEnabled = true,
            desktopMode = true,
            privateMode = true,
            textZoomPercent = 130
        )
        storage.saveSettings(updatedSettings)
        val loadedSettings = storage.loadSettings()
        assertEquals(BrowserLanguage.ENGLISH, loadedSettings.language)
        assertEquals(BrowserSearchEngine.BING, loadedSettings.defaultEngine)
        assertEquals(130, loadedSettings.textZoomPercent)
        assertTrue(loadedSettings.desktopMode)
        assertTrue(loadedSettings.privateMode)

        // Bookmarks toggle
        val (addedList, added) = storage.toggleBookmark("موسوعة", "https://ar.wikipedia.org")
        assertTrue(added)
        assertEquals(1, addedList.size)
        val (removedList, stillPresent) = storage.toggleBookmark("موسوعة", "https://ar.wikipedia.org")
        assertFalse(stillPresent)
        assertTrue(removedList.isEmpty())

        // History
        val history = storage.addHistoryEntry("ويكيبيديا", "https://ar.wikipedia.org")
        assertEquals(1, history.size)
        assertTrue(storage.clearHistory().isEmpty())

        // Save HTML download operation
        val dlResult = storage.saveHtmlPageLocally(
            "صفحة اختبار",
            "https://example.com",
            "<html><body>Test</body></html>",
            BrowserLanguage.ENGLISH
        )
        assertTrue(dlResult.isSuccess)
        assertEquals(1, dlResult.getOrThrow().size)
        assertEquals("Saved on device", dlResult.getOrThrow().first().status)
        assertTrue(storage.clearDownloads().isEmpty())
        assertEquals("Arna (Search)", BrowserSearchEngine.DUCKDUCKGO.displayTitle(BrowserLanguage.ENGLISH))
        assertEquals("Arna (بحث)", BrowserSearchEngine.DUCKDUCKGO.displayTitle(BrowserLanguage.ARABIC))
    }

    @Test
    fun `placeholder arna ai repository returns bilingual sample labeled output`() = runBlocking {
        val repo = PlaceholderBrowserAiRepository()
        assertFalse(repo.isLiveAiEnabled)

        val summaryAr = repo.summarizePage(
            "مقال تجريبي",
            "https://example.com",
            "هذه جملة طويلة لاختبار التلخيص المحلي في التطبيق.",
            BrowserLanguage.ARABIC
        )
        assertTrue(summaryAr.isSampleMode)
        assertTrue(summaryAr.content.contains("Arna ai"))
        assertTrue(summaryAr.content.contains("Firebase"))

        val summaryEn = repo.summarizePage(
            "Sample Article",
            "https://example.com",
            "This is a sample paragraph to verify English Arna ai output.",
            BrowserLanguage.ENGLISH
        )
        assertTrue(summaryEn.isSampleMode)
        assertTrue(summaryEn.content.contains("Arna ai"))
        assertTrue(summaryEn.content.contains("Key extracted highlights"))

        val translation = repo.translatePage("مقال", "Hello world", "العربية", BrowserLanguage.ARABIC)
        assertTrue(translation.isSampleMode)
        assertTrue(translation.content.contains("Arna ai"))
        assertTrue(translation.content.contains("العربية"))
    }

    @Test
    fun `search engines build and rewrite language-specific urls and headers`() {
        val ddgAr = BrowserSearchEngine.DUCKDUCKGO.buildSearchUrl("Facebook", BrowserLanguage.ARABIC)
        assertTrue(ddgAr.startsWith("https://arna.com/"))
        assertTrue(ddgAr.contains("kl=xa-ar"))
        assertTrue(ddgAr.contains("kad=ar_SA"))

        val ddgEn = BrowserSearchEngine.DUCKDUCKGO.buildSearchUrl("Facebook", BrowserLanguage.ENGLISH)
        assertTrue(ddgEn.startsWith("https://arna.com/"))
        assertTrue(ddgEn.contains("kl=us-en"))
        assertTrue(ddgEn.contains("kad=en_US"))

        val homeAr = BrowserSearchEngine.DUCKDUCKGO.homeUrlFor(BrowserLanguage.ARABIC)
        assertTrue(homeAr.startsWith("https://arna.com/"))

        val rewrittenAr = BrowserSearchEngine.rewriteSearchUrlForLanguage(
            "https://duckduckgo.com/?q=Facebook&ia=web",
            BrowserLanguage.ARABIC
        )
        assertTrue(rewrittenAr.startsWith("https://arna.com/"))
        assertTrue(rewrittenAr.contains("kl=xa-ar"))
        assertTrue(rewrittenAr.contains("kad=ar_SA"))

        val displayMapped = BrowserSearchEngine.toArnaDisplayUrl("https://duckduckgo.com/?q=Arna&kl=xa-ar")
        assertTrue(displayMapped.startsWith("https://arna.com/"))
        val backendMapped = BrowserSearchEngine.toSearchBackendUrl("https://arna.com/?q=Arna&kl=xa-ar")
        assertTrue(backendMapped.startsWith("https://duckduckgo.com/"))

        val wikiAr = BrowserSearchEngine.WIKIPEDIA.buildSearchUrl("Android", BrowserLanguage.ARABIC)
        assertTrue(wikiAr.startsWith("https://ar.wikipedia.org"))
        val wikiEn = BrowserSearchEngine.WIKIPEDIA.buildSearchUrl("Android", BrowserLanguage.ENGLISH)
        assertTrue(wikiEn.startsWith("https://en.wikipedia.org"))

        val headersAr = BrowserSearchEngine.buildLanguageHeaders(BrowserLanguage.ARABIC)
        assertTrue(headersAr["Accept-Language"]?.startsWith("ar") == true)

        val initialRepeat = com.example.audio.AudioPlaybackManager.isRepeatEnabled.value
        val toggled = com.example.audio.AudioPlaybackManager.toggleRepeat()
        assertEquals(!initialRepeat, toggled)
        com.example.audio.AudioPlaybackManager.toggleRepeat()
    }

    @Test
    fun `studio repository persists appLanguage and shortcut iconStyle`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val prefs = com.example.data.local.StudioPreferencesRepository(context)
        prefs.setAppLanguage(BrowserLanguage.ENGLISH)
        assertEquals(BrowserLanguage.ENGLISH, prefs.appLanguage.value)
        prefs.setAppLanguage(BrowserLanguage.ARABIC)
        assertEquals(BrowserLanguage.ARABIC, prefs.appLanguage.value)

        val customShortcut = com.example.data.model.AppShortcut(
            id = "test_ayah_tile",
            name = "آية ويدجت",
            customLabel = "آية ويدجت",
            iconColor = 0xFF2D6FE4L,
            iconSymbol = "Ayah",
            iconStyle = "OUTLINE_ROUNDED",
            isActive = true,
            layerIndex = 1
        )
        prefs.addOrUpdateShortcut(customShortcut)
        val reloaded = prefs.shortcuts.value.firstOrNull { it.id == "test_ayah_tile" }
        assertEquals("OUTLINE_ROUNDED", reloaded?.iconStyle)
        assertEquals("Ayah", reloaded?.iconSymbol)
    }

    @Test
    fun `video quality catalog covers 144p to 12K and real download store has no fake entries`() {
        val ids = com.example.data.downloads.VideoQualityCatalog.allVideoQualities.map { it.id }
        assertTrue(ids.contains("auto"))
        assertTrue(ids.contains("144p"))
        assertTrue(ids.contains("240p"))
        assertTrue(ids.contains("360p"))
        assertTrue(ids.contains("480p"))
        assertTrue(ids.contains("720p"))
        assertTrue(ids.contains("1080p"))
        assertTrue(ids.contains("1440p"))
        assertTrue(ids.contains("2160p"))
        assertTrue(ids.contains("4320p"))
        assertTrue(ids.contains("6480p"))

        val context = ApplicationProvider.getApplicationContext<Context>()
        val store = com.example.data.downloads.RealDownloadStore(context)
        assertTrue(store.loadRecords().isEmpty())
        val invalid = store.startRealDownload(
            "not-a-valid-url",
            com.example.data.downloads.MediaDownloadCategory.VIDEO,
            "1080p"
        )
        assertTrue(invalid.isFailure)
    }

    @Test
    fun `arna ai create generate edit modes and wallpaper ai repository generate valid outputs`(): Unit = runBlocking {
        val aiRepo = PlaceholderBrowserAiRepository()
        val createRes = aiRepo.runUniversalTask(
            mode = com.example.data.ai.BrowserAiTaskMode.CREATE,
            prompt = "خطة دراسة أسبوعية",
            pageTitle = "الرئيسية",
            pageUrl = "about:blank",
            pageExcerpt = "",
            language = BrowserLanguage.ARABIC
        )
        assertTrue(createRes.isSampleMode)
        assertTrue(createRes.content.contains("Arna ai"))

        val genRes = aiRepo.runUniversalTask(
            mode = com.example.data.ai.BrowserAiTaskMode.GENERATE,
            prompt = "Generate Kotlin helper",
            pageTitle = "Docs",
            pageUrl = "https://example.com",
            pageExcerpt = "",
            language = BrowserLanguage.ENGLISH
        )
        assertTrue(genRes.isSampleMode)
        assertTrue(genRes.content.contains("Generate Anything"))

        val editRes = aiRepo.runUniversalTask(
            mode = com.example.data.ai.BrowserAiTaskMode.EDIT,
            prompt = "تحسين الصياغة",
            sourceContentToEdit = "نص أولي للتعديل",
            pageTitle = "محرر",
            pageUrl = "about:blank",
            pageExcerpt = "",
            language = BrowserLanguage.ARABIC
        )
        assertTrue(editRes.isSampleMode)
        assertTrue(editRes.content.contains("نص أولي للتعديل"))

        val context = ApplicationProvider.getApplicationContext<Context>()
        val wallpaperRepo = com.example.data.ai.PlaceholderWallpaperAiRepository()
        val preset = com.example.data.ai.wallpaperAiPresets.first()
        val wpResult = wallpaperRepo.generateWallpaper(context, "زخرفة ذهبية هادئة", preset)
        assertTrue(wpResult.isSampleMode)
        val outFile = java.io.File(wpResult.imageFilePath)
        assertTrue(outFile.exists())
        assertTrue(outFile.length() > 1000L)
        outFile.delete()
    }

    @Test
    fun `default browser defaults to arabic in-app browser and supports switching`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val storage = BrowserStorageManager(context)

        val initial = storage.loadSettings()
        assertEquals(BrowserLanguage.ARABIC, initial.language)
        assertEquals(com.example.data.browser.DefaultBrowserTarget.IN_APP_ARABIC, initial.defaultBrowserTarget)

        storage.saveSettings(
            initial.copy(
                defaultBrowserTarget = com.example.data.browser.DefaultBrowserTarget.EXTERNAL_SYSTEM,
                defaultEngine = BrowserSearchEngine.GOOGLE,
                language = BrowserLanguage.ENGLISH
            )
        )
        val reloaded = storage.loadSettings()
        assertEquals(com.example.data.browser.DefaultBrowserTarget.EXTERNAL_SYSTEM, reloaded.defaultBrowserTarget)
        assertEquals(BrowserSearchEngine.GOOGLE, reloaded.defaultEngine)
        assertEquals(BrowserLanguage.ENGLISH, reloaded.language)

        val googleAr = BrowserSearchEngine.GOOGLE.buildSearchUrl("أخبار", BrowserLanguage.ARABIC)
        assertTrue(googleAr.contains("hl=ar"))
        assertTrue(googleAr.contains("lr=lang_ar"))
        val googleEn = BrowserSearchEngine.GOOGLE.buildSearchUrl("news", BrowserLanguage.ENGLISH)
        assertTrue(googleEn.contains("hl=en"))
        assertFalse(googleEn.contains("lr=lang_ar"))
    }

    @Test
    fun `real download store auto detects category quality and stores internally`() {
        assertEquals(
            com.example.data.downloads.MediaDownloadCategory.VIDEO,
            com.example.data.downloads.RealDownloadStore.detectCategory("https://example.com/movie_1080p.mp4")
        )
        assertEquals(
            com.example.data.downloads.MediaDownloadCategory.AUDIO,
            com.example.data.downloads.RealDownloadStore.detectCategory("https://example.com/recitation.mp3")
        )
        assertEquals(
            com.example.data.downloads.MediaDownloadCategory.IMAGE,
            com.example.data.downloads.RealDownloadStore.detectCategory("https://example.com/wallpaper.png")
        )
        assertEquals(
            com.example.data.downloads.MediaDownloadCategory.APP_APK,
            com.example.data.downloads.RealDownloadStore.detectCategory("https://example.com/app-release.apk")
        )
        assertEquals(
            com.example.data.downloads.MediaDownloadCategory.DOCUMENT,
            com.example.data.downloads.RealDownloadStore.detectCategory("https://example.com/book.pdf")
        )
        assertEquals(
            "1080p FHD تلقائي",
            com.example.data.downloads.RealDownloadStore.detectAutoQualityLabel(
                com.example.data.downloads.MediaDownloadCategory.VIDEO,
                "https://example.com/stream_1080p.mp4"
            )
        )
    }

    @Test
    fun `ai widget generator custom background json roundtrip and custom day alerts work`() {
        val context = ApplicationProvider.getApplicationContext<Context>()

        val aiRes = com.example.ai.AiImageWidgetAnalyzer.generateWidgetFromAi(
            prompt = "مواقيت الصلاة الذهبية",
            backgroundImageUri = "file:///data/user/0/com.example/files/widget_bgs/bg.png",
            backgroundDimLevel = 0.25f
        )
        assertEquals(com.example.data.model.WidgetType.PRAYER_TIMES, aiRes.detectedType)
        assertEquals("file:///data/user/0/com.example/files/widget_bgs/bg.png", aiRes.generatedConfig.customBackgroundUri)
        assertEquals(0.25f, aiRes.generatedConfig.backgroundDimLevel, 0.01f)

        val roundtrip = com.example.data.model.WidgetConfig.fromJsonString(aiRes.generatedConfig.toJsonString()).getOrThrow()
        assertEquals("file:///data/user/0/com.example/files/widget_bgs/bg.png", roundtrip.customBackgroundUri)
        assertEquals(0.25f, roundtrip.backgroundDimLevel, 0.01f)

        // Custom Days Alert Persistence
        val prefs = com.example.data.local.StudioPreferencesRepository(context)
        val fastingAlert = com.example.data.model.WidgetAlert(
            title = "صيام الإثنين والخميس",
            hour = 4,
            minute = 15,
            repeatMode = "أيام مخصصة",
            isDaily = false,
            selectedDays = listOf(java.util.Calendar.MONDAY, java.util.Calendar.THURSDAY)
        )
        prefs.addOrUpdateAlert(fastingAlert)
        val reloaded = prefs.alerts.value.firstOrNull { it.id == fastingAlert.id }!!
        assertFalse(reloaded.isDaily)
        assertEquals(listOf(java.util.Calendar.MONDAY, java.util.Calendar.THURSDAY), reloaded.selectedDays)
        assertEquals("الإثنين، الخميس", reloaded.displayRepeatLabel())

        // Vault Media Store
        val vaultStore = com.example.data.local.VaultMediaStore(context)
        val tempFile = java.io.File(context.cacheDir, "vault_sample.txt").apply {
            writeText("محتوى سري داخل الخزنة")
        }
        val savedItem = kotlinx.coroutines.runBlocking {
            vaultStore.importExistingFile(
                sourceFile = tempFile,
                title = "ملاحظة سرية.txt",
                type = com.example.data.local.VaultMediaType.FILE,
                mimeType = "text/plain"
            ).getOrThrow()
        }
        assertTrue(java.io.File(savedItem.localPath).exists())
        assertTrue(vaultStore.loadItems().any { it.id == savedItem.id })
        val afterDelete = vaultStore.deleteItem(savedItem)
        assertFalse(afterDelete.any { it.id == savedItem.id })
        tempFile.delete()
    }

    @Test
    fun `duckduckgo mascot assets and google play browser promo links are blocked`() {
        assertTrue(com.example.ui.screens.isBlockedDuckPromoUrl("https://play.google.com/store/apps/details?id=com.duckduckgo.mobile.android"))
        assertTrue(com.example.ui.screens.isBlockedDuckPromoUrl("https://duckduckgo.com/app"))
        assertTrue(com.example.ui.screens.isBlockedDuckPromoUrl("https://duckduckgo.com/install"))
        assertFalse(com.example.ui.screens.isBlockedDuckPromoUrl("https://duckduckgo.com/?q=news"))

        assertTrue(com.example.ui.screens.isBlockedDuckAssetRequest("https://duckduckgo.com/assets/icons/dax-128.png"))
        assertTrue(com.example.ui.screens.isBlockedDuckAssetRequest("https://duckduckgo.com/assets/logo_header.v108.svg"))
        assertTrue(com.example.ui.screens.isBlockedDuckAssetRequest("https://static.duckduckgo.com/assets/duck_icon.png"))
        assertFalse(com.example.ui.screens.isBlockedDuckAssetRequest("https://external-content.duckduckgo.com/iu/?u=https://example.com/photo.jpg"))
        assertFalse(com.example.ui.screens.isBlockedDuckAssetRequest("https://duckduckgo.com/?q=test&ia=web"))
    }
}
