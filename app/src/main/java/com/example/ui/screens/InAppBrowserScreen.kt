package com.example.ui.screens

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FileDownload
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import com.example.R
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.data.ai.BrowserAiRepository
import com.example.data.ai.BrowserAiResponse
import com.example.data.ai.BrowserAiTaskMode
import com.example.data.ai.PlaceholderBrowserAiRepository
import com.example.data.browser.BrowserLanguage
import com.example.data.browser.BrowserSearchEngine
import com.example.data.browser.BrowserSettingsConfig
import com.example.data.browser.BrowserStorageManager
import com.example.data.browser.DefaultBrowserTarget
import com.example.ui.AppScreen
import com.example.ui.MainViewModel
import com.example.ui.screens.browser.BrowserAiAssistantSheet
import com.example.ui.screens.browser.BrowserBookmarksSheet
import com.example.ui.screens.browser.BrowserDownloadsSheet
import com.example.ui.screens.browser.BrowserHistorySheet
import com.example.ui.screens.browser.BrowserSettingsSheet
import com.example.ui.screens.browser.BrowserToolsMenuSheet
import com.example.ui.screens.browser.BrowserTranslateSheet
import com.example.ui.screens.browser.browserStringsFor
import com.example.ui.theme.AccentAmber
import com.example.ui.theme.AccentGreen
import com.example.ui.theme.AccentPurple
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.PrimaryCyan
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONTokener
import java.io.File
import java.util.Collections
import java.util.WeakHashMap
import kotlin.coroutines.resume

private fun isEmulatorEnvironment(): Boolean {
    val brand = Build.BRAND.lowercase()
    val device = Build.DEVICE.lowercase()
    val fingerprint = Build.FINGERPRINT.lowercase()
    val hardware = Build.HARDWARE.lowercase()
    val model = Build.MODEL.lowercase()
    val manufacturer = Build.MANUFACTURER.lowercase()
    val product = Build.PRODUCT.lowercase()

    return (brand.startsWith("generic") && device.startsWith("generic")) ||
        fingerprint.startsWith("generic") ||
        fingerprint.startsWith("unknown") ||
        hardware.contains("goldfish") ||
        hardware.contains("ranchu") ||
        hardware.contains("cutf") ||
        hardware.contains("virtio") ||
        hardware.contains("crosvm") ||
        device.contains("vsoc") ||
        device.contains("emu") ||
        model.contains("google_sdk") ||
        model.contains("emulator") ||
        model.contains("android sdk built for") ||
        model.contains("cuttlefish") ||
        manufacturer.contains("genymotion") ||
        product.contains("sdk") ||
        product.contains("emulator") ||
        product.contains("simulator") ||
        product.contains("aosp_cf")
}

private fun syncSearchEngineLanguageCookies(language: BrowserLanguage) {
    runCatching {
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        if (language == BrowserLanguage.ARABIC) {
            cm.setCookie("https://duckduckgo.com", "kl=xa-ar; path=/")
            cm.setCookie("https://duckduckgo.com", "kad=ar_SA; path=/")
        } else {
            cm.setCookie("https://duckduckgo.com", "kl=us-en; path=/")
            cm.setCookie("https://duckduckgo.com", "kad=en_US; path=/")
        }
        cm.flush()
    }
}

internal fun isBlockedDuckPromoUrl(url: String): Boolean {
    val lower = url.lowercase()
    return (lower.contains("play.google.com") && lower.contains("duckduckgo")) ||
        (lower.contains("market://") && lower.contains("duckduckgo")) ||
        (lower.contains("apps.apple.com") && lower.contains("duckduckgo")) ||
        lower.contains("duckduckgo.com/app") ||
        lower.contains("duckduckgo.com/install") ||
        lower.contains("duckduckgo.com/download") ||
        lower.contains("duckduckgo.com/browser")
}

internal fun isBlockedDuckAssetRequest(url: String): Boolean {
    val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return false
    val host = uri.host?.lowercase() ?: return false
    // Preserve external-content thumbnails & favicons for search results
    if (host.contains("external-content.duckduckgo.com")) return false
    val isDdgHost = host == "duckduckgo.com" || host == "www.duckduckgo.com" ||
        host == "static.duckduckgo.com" || host == "assets.duckduckgo.com" ||
        host.endsWith(".duckduckgo.com")
    if (!isDdgHost) return false

    val path = (uri.path ?: "").lowercase()
    val full = url.lowercase()
    val isAssetFile = path.endsWith(".svg") || path.endsWith(".png") ||
        path.endsWith(".jpg") || path.endsWith(".jpeg") ||
        path.endsWith(".webp") || path.endsWith(".gif") || path.endsWith(".ico")
    if (!isAssetFile) return false

    return full.contains("dax") ||
        full.contains("duck") ||
        full.contains("mascot") ||
        full.contains("google-play") ||
        full.contains("google_play") ||
        full.contains("play-store") ||
        full.contains("play_store") ||
        full.contains("app-promo") ||
        full.contains("browser-promo") ||
        full.contains("mobile-promo") ||
        full.contains("logo_homepage") ||
        full.contains("/assets/logo") ||
        full.contains("/assets/icons/dax") ||
        full.contains("favicon")
}

private fun rebrandSearchEnginePage(
    view: WebView?,
    url: String?,
    language: BrowserLanguage = BrowserLanguage.ARABIC
) {
    if (view == null || url.isNullOrBlank()) return
    val lower = url.lowercase()
    if (!lower.contains("duckduckgo.com") && !lower.contains("arna.com")) return
    val isArabic = language == BrowserLanguage.ARABIC
    val js = """
        (function() {
            try {
                var isAr = $isArabic;
                var arnaSvgMark = '<svg data-arna-clean="1" width="42" height="42" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">' +
                    '<defs><linearGradient id="arnaG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#22D3EE"/><stop offset="50%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#A855F7"/></linearGradient></defs>' +
                    '<circle cx="48" cy="48" r="44" fill="#0F172A" stroke="url(#arnaG)" stroke-width="4"/>' +
                    '<path d="M48 20 L25 70 L35.5 70 L48 41.5 L60.5 70 L71 70 Z" fill="url(#arnaG)"/>' +
                    '<path d="M37 55 L59 55 L55.5 62 L40.5 62 Z" fill="#FFFFFF"/>' +
                    '</svg>';

                var arUiMap = {
                    'all': 'الكل',
                    'web': 'الكل',
                    'images': 'صور',
                    'videos': 'فيديوهات',
                    'news': 'الأخبار',
                    'maps': 'الخرائط',
                    'shopping': 'التسوق',
                    'search assist': 'مساعد البحث',
                    'assist': 'المساعد',
                    'private': 'خاص',
                    'region': 'المنطقة',
                    'all regions': 'كل المناطق',
                    'safe search': 'البحث الآمن',
                    'safe search: moderate': 'البحث الآمن: معتدل',
                    'safe search: strict': 'البحث الآمن: صارم',
                    'safe search: off': 'البحث الآمن: متوقف',
                    'moderate': 'معتدل',
                    'strict': 'صارم',
                    'off': 'متوقف',
                    'date': 'التاريخ',
                    'any time': 'أي وقت',
                    'past day': 'آخر يوم',
                    'past week': 'آخر أسبوع',
                    'past month': 'آخر شهر',
                    'past year': 'آخر سنة',
                    'more results': 'المزيد من النتائج',
                    'no more results': 'لا توجد نتائج إضافية',
                    'results': 'النتائج',
                    'settings': 'الإعدادات',
                    'all settings': 'كل الإعدادات',
                    'themes': 'الثيمات',
                    'privacy': 'الخصوصية',
                    'feedback': 'ملاحظات',
                    'about': 'حول',
                    'clear': 'مسح',
                    'search': 'بحث',
                    'search privately': 'ابحث في الويب...',
                    'meanings': 'المعاني',
                    'definitions': 'التعريفات',
                    'related searches': 'عمليات بحث ذات صلة',
                    'show more': 'عرض المزيد',
                    'next': 'التالي',
                    'previous': 'السابق',
                    'did you mean': 'هل تقصد',
                    'including results for': 'تضمين نتائج لـ',
                    'search only for': 'ابحث فقط عن'
                };

                function injectArnaStyles() {
                    var styleId = 'arna-browser-injected-css';
                    var styleEl = document.getElementById(styleId);
                    if (!styleEl) {
                        styleEl = document.createElement('style');
                        styleEl.id = styleId;
                        (document.head || document.documentElement).appendChild(styleEl);
                    }
                    styleEl.textContent =
                        '[data-testid*="region" i], [class*="region-filter" i], [class*="dropdown--region" i], .dropdown--region, .zci-region, ' +
                        '[data-testid*="promo" i], [data-testid*="banner" i], [data-testid*="app-promo" i], [data-testid*="browser-promo" i], ' +
                        '[data-testid*="download" i], [data-testid*="install" i], [class*="serp-promo" i], [class*="mobile-promo" i], ' +
                        '[class*="app-promo" i], [class*="browser-promo" i], [class*="atb-promo" i], [class*="google-play" i], ' +
                        '[id*="promo" i], a[href*="play.google.com/store/apps/details?id=com.duckduckgo" i], ' +
                        'a[href*="duckduckgo.com/app" i], a[href*="duckduckgo.com/install" i], a[href*="duckduckgo.com/download" i], ' +
                        'a[href*="duckduckgo.com/browser" i], img[src*="dax" i], img[src*="duck" i], img[alt*="dax" i], img[alt*="duck" i], ' +
                        'svg[aria-label*="duck" i], svg[aria-label*="dax" i] { ' +
                        '  display: none !important; visibility: hidden !important; width: 0 !important; height: 0 !important; ' +
                        '  overflow: hidden !important; pointer-events: none !important; margin: 0 !important; padding: 0 !important; ' +
                        '} ' +
                        '#duckbar, #duckbar_static, .zcm__list, [role="tablist"], [data-testid="search-tabs"] { ' +
                        '  display: flex !important; flex-direction: row !important; align-items: center !important; ' +
                        '  gap: 14px !important; flex-wrap: nowrap !important; overflow-x: auto !important; ' +
                        '  padding: 6px 12px !important; direction: ' + (isAr ? 'rtl' : 'ltr') + ' !important; ' +
                        '} ' +
                        '#duckbar li, #duckbar_static li, .zcm__list li, [role="tablist"] > *, [data-testid="search-tabs"] > * { ' +
                        '  margin: 0 !important; padding: 0 !important; flex-shrink: 0 !important; ' +
                        '} ' +
                        '#duckbar a, .zcm__link, [role="tab"], [data-testid="search-tabs"] a, [data-testid="search-tabs"] button { ' +
                        '  display: inline-flex !important; align-items: center !important; white-space: nowrap !important; ' +
                        '  padding: 6px 8px !important; margin: 0 !important; ' +
                        '}';
                }

                function hideAndRemove(el) {
                    if (!el || el === document.body || el === document.documentElement) return;
                    el.style.setProperty('display', 'none', 'important');
                    el.style.setProperty('visibility', 'hidden', 'important');
                    if (el.parentNode) {
                        el.parentNode.removeChild(el);
                    }
                }

                function findPromoCardRoot(el) {
                    var current = el;
                    for (var step = 0; step < 6; step++) {
                        var parent = current.parentElement;
                        if (!parent || parent === document.body || parent === document.documentElement) break;
                        var pTag = (parent.tagName || '').toUpperCase();
                        if (pTag === 'MAIN' || pTag === 'BODY' || pTag === 'HTML' || pTag === 'HEADER' || pTag === 'NAV') break;
                        var pid = (parent.id || '').toLowerCase();
                        if (pid === 'links' || pid === 'web_content_wrapper' || pid === 'react-layout') break;
                        if (parent.getAttribute('role') === 'main') break;
                        if (parent.querySelector('article, [data-testid="result"], input[type="search"], input[type="text"]')) break;
                        var pTxt = (parent.innerText || '').trim();
                        if (pTxt.length > 320) break;
                        current = parent;
                    }
                    return current;
                }

                function applyArnaRebrand() {
                    injectArnaStyles();
                    if (document.documentElement) {
                        document.documentElement.setAttribute('lang', isAr ? 'ar' : 'en');
                        document.documentElement.setAttribute('dir', isAr ? 'rtl' : 'ltr');
                    }

                    // 1. Completely remove DuckDuckGo browser / Google Play promo cards and region filters
                    var promoPattern = /switch\s+to\s+our\s+browser|protect\s+your\s+data\s+as\s+you\s+search|get\s+it\s+on\s+google\s+play|get\s+on\s+google\s+play|try\s+the\s+duckduckgo\s+browser|get\s+the\s+duckduckgo\s+browser|download\s+duckduckgo|install\s+duckduckgo|use\s+our\s+browser|get\s+our\s+browser|set\s+duckduckgo\s+as\s+default|انتقل\s+إلى\s+متصفحنا|احم[ِى]?\s+بياناتك|احصل\s+عليه\s+من\s+google\s+play|تنزيل\s+duckduckgo|جر[ّ]?ب\s+متصفح/i;
                    var promoHrefPattern = /play\.google\.com\/store\/apps\/details\?id=com\.duckduckgo|market:\/\/details\?id=com\.duckduckgo|duckduckgo\.com\/(app|install|download|browser)/i;

                    var candidates = Array.prototype.slice.call(
                        document.querySelectorAll('a, button, p, span, h1, h2, h3, h4, div, section, aside, label')
                    );
                    for (var i = 0; i < candidates.length; i++) {
                        var el = candidates[i];
                        if (!el || !el.isConnected || el.dataset.arnaChecked === '1') continue;
                        if (el.closest('article') || el.closest('[data-testid="result"]')) continue;

                        var href = (el.getAttribute('href') || '').trim();
                        var aria = (el.getAttribute('aria-label') || '').trim();
                        var txt = (el.innerText || el.textContent || '').trim();

                        if (promoHrefPattern.test(href) || (txt && txt.length <= 260 && promoPattern.test(txt)) || (aria && promoPattern.test(aria))) {
                            var cardRoot = findPromoCardRoot(el);
                            hideAndRemove(cardRoot);
                            continue;
                        }

                        if (!txt || txt.length > 90) continue;
                        var hasSwitchControl = el.querySelector('input[type="checkbox"], [role="switch"]') !== null ||
                            el.getAttribute('role') === 'switch';
                        var isCountryRegionFilter = /^(السعودية|saudi arabia|saudi|region|المنطقة|كل المناطق|all regions|البلد|country)(\s*[▼▾⌄v])?$/i.test(txt) ||
                            (hasSwitchControl && /(السعودية|saudi|region|المنطقة|البلد|country)/i.test(txt));
                        if (isCountryRegionFilter && el.children.length <= 4) {
                            el.style.setProperty('display', 'none', 'important');
                            el.dataset.arnaChecked = '1';
                            if (el.parentElement && el.parentElement.children.length <= 2 &&
                                el.parentElement.querySelector('input[type="checkbox"], [role="switch"]')) {
                                el.parentElement.style.setProperty('display', 'none', 'important');
                            }
                        }
                    }

                    // 2. Replace "Ask Duck.ai" / "Duck.ai" buttons/links/tabs with "Arna ai"
                    var aiTargets = document.querySelectorAll('a, button, span, div[role="tab"]');
                    for (var j = 0; j < aiTargets.length; j++) {
                        var ael = aiTargets[j];
                        if (!ael || !ael.isConnected || ael.dataset.arnaAiDone === '1') continue;
                        if (ael.closest('article') || ael.closest('[data-testid="result"]')) continue;
                        var atxt = (ael.innerText || '').trim();
                        if (/^(ask\s*)?duck\.ai$/i.test(atxt)) {
                            ael.dataset.arnaAiDone = '1';
                            ael.innerHTML = '<span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;color:#C084FC;">&#10024; Arna ai</span>';
                            var clickTarget = ael.closest('a, button') || ael;
                            if (clickTarget && !clickTarget.dataset.arnaAiWired) {
                                clickTarget.dataset.arnaAiWired = '1';
                                clickTarget.addEventListener('click', function(ev) {
                                    ev.preventDefault();
                                    ev.stopPropagation();
                                    window.location.href = 'arna://open-ai';
                                }, true);
                            }
                        }
                    }

                    // 3. Remove ALL DuckDuckGo Dax duck mascot <img> elements 100%
                    var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
                    for (var m = 0; m < imgs.length; m++) {
                        var img = imgs[m];
                        if (!img || !img.isConnected) continue;
                        var imgSrc = (img.getAttribute('src') || img.currentSrc || '').toLowerCase();
                        var imgMeta = ((img.getAttribute('alt') || '') + ' ' +
                            (img.getAttribute('aria-label') || '') + ' ' +
                            (img.className || '') + ' ' +
                            (img.id || '')).toLowerCase();
                        var inSearchResult = !!(img.closest('article') || img.closest('[data-testid="result"]'));
                        var isDdgNativeAsset = imgSrc.indexOf('duckduckgo.com/assets') !== -1 ||
                            /dax|duck_icon|duck-icon|mascot|logo_homepage|google[-_]play/.test(imgSrc);
                        if (inSearchResult && !isDdgNativeAsset) continue;

                        var inBrandOrChrome = !!(img.closest('header, nav, form, aside, footer, [class*="promo" i], [class*="banner" i], [data-testid*="logo" i], [class*="logo" i], a[href="/"], a[href*="duckduckgo.com"], a[href*="arna.com"]'));
                        var isDuckImg = isDdgNativeAsset || /dax|duck|ddg|logo|mascot/.test(imgSrc) || /dax|duck|duckduckgo|logo/.test(imgMeta) ||
                            (inBrandOrChrome && imgSrc.indexOf('data:image') === 0);

                        if (isDuckImg) {
                            var imgParent = img.parentElement;
                            hideAndRemove(img);
                            if (imgParent && !(imgParent.innerText || '').trim() && imgParent.children.length === 0 && !imgParent.closest('form')) {
                                hideAndRemove(imgParent);
                            }
                        }
                    }

                    // 4. Replace main DuckDuckGo brand logo blocks with clean geometric Arna (no duck)
                    var logoSelectors = [
                        'header a[href="/"]',
                        'header a[href*="duckduckgo.com"]',
                        'header a[href*="arna.com"]',
                        'nav a[href="/"]',
                        'main a[href="/"]',
                        '[data-testid*="logo" i]',
                        '[class*="logo" i]',
                        '[class*="Logo" i]',
                        '[class*="header__logo" i]',
                        '#logo_homepage_link'
                    ];
                    var logos = Array.prototype.slice.call(document.querySelectorAll(logoSelectors.join(',')));
                    for (var k = 0; k < logos.length; k++) {
                        var logo = logos[k];
                        if (!logo || !logo.isConnected || logo.dataset.arnaLogoDone === '1') continue;
                        if (logo.closest('article') || logo.closest('[data-testid="result"]')) continue;
                        var rect = logo.getBoundingClientRect ? logo.getBoundingClientRect() : null;
                        if (rect && rect.height > 200) continue;
                        logo.dataset.arnaLogoDone = '1';
                        var isLargeCenter = rect && (rect.height >= 44 || logo.closest('main'));
                        if (logo.closest('form')) {
                            hideAndRemove(logo);
                        } else {
                            logo.innerHTML = isLargeCenter
                                ? '<span style="display:inline-flex;align-items:center;justify-content:center;gap:12px;font-family:sans-serif;font-weight:900;font-size:28px;letter-spacing:0.3px;color:#FFFFFF;">' + arnaSvgMark + '<span>Arna</span></span>'
                                : '<span style="display:inline-flex;align-items:center;gap:8px;font-family:sans-serif;font-weight:900;font-size:19px;letter-spacing:0.3px;color:#FFFFFF;"><span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:linear-gradient(135deg,#22D3EE,#A855F7);"></span>Arna</span>';
                            logo.style.textDecoration = 'none';
                        }
                    }

                    // 5. Remove ANY remaining Dax duck SVGs anywhere on the page (including inside <form>, search box, badges, header, footer, aside)
                    var allSvgs = Array.prototype.slice.call(document.querySelectorAll('svg'));
                    for (var s = 0; s < allSvgs.length; s++) {
                        var svg = allSvgs[s];
                        if (!svg || !svg.isConnected || svg.getAttribute('data-arna-clean') === '1' || svg.dataset.arnaSvgDone === '1') continue;
                        if (svg.closest('article') || svg.closest('[data-testid="result"]')) continue;

                        var svgOuter = (svg.outerHTML || '').toLowerCase();
                        var titleNode = svg.querySelector('title');
                        var sLabel = ((svg.getAttribute('aria-label') || '') + ' ' +
                            (svg.getAttribute('title') || '') + ' ' +
                            (svg.getAttribute('class') || '') + ' ' +
                            (svg.id || '') + ' ' +
                            (titleNode ? titleNode.textContent : '')).toLowerCase();

                        var hasDaxColors = svgOuter.indexOf('#de5833') !== -1 ||
                            svgOuter.indexOf('#e37151') !== -1 ||
                            svgOuter.indexOf('#dc5832') !== -1 ||
                            svgOuter.indexOf('#d54d2a') !== -1 ||
                            svgOuter.indexOf('222, 88, 51') !== -1 ||
                            svgOuter.indexOf('222,88,51') !== -1 ||
                            svgOuter.indexOf('#65bc46') !== -1 ||
                            svgOuter.indexOf('dax') !== -1 ||
                            svgOuter.indexOf('duck') !== -1;
                        if (!hasDaxColors) {
                            var shapes = svg.querySelectorAll('circle, path, rect, g');
                            for (var sh = 0; sh < shapes.length && sh < 8; sh++) {
                                try {
                                    var sf = (window.getComputedStyle(shapes[sh]).fill || '').toLowerCase();
                                    if (sf.indexOf('222, 88, 51') !== -1 ||
                                        sf.indexOf('227, 113, 81') !== -1 ||
                                        sf.indexOf('220, 88, 50') !== -1 ||
                                        sf.indexOf('101, 188, 70') !== -1) {
                                        hasDaxColors = true;
                                        break;
                                    }
                                } catch (_ce) {}
                            }
                        }
                        var hasDuckMeta = /duck|dax|ddg/.test(sLabel);
                        var sRect = svg.getBoundingClientRect ? svg.getBoundingClientRect() : null;
                        var isLargeHeaderOrMainEmblem = !!(sRect && sRect.width >= 36 && sRect.height >= 36 && sRect.width <= 260 && sRect.top < 420 &&
                            (svg.closest('main, header, nav') !== null) && !svg.closest('form') && !svg.closest('button[type="submit"]'));

                        if (hasDaxColors || hasDuckMeta || isLargeHeaderOrMainEmblem) {
                            svg.dataset.arnaSvgDone = '1';
                            var svgParent = svg.parentElement;
                            if (svg.closest('form') || hasDaxColors || hasDuckMeta) {
                                hideAndRemove(svg);
                                if (svgParent && !(svgParent.innerText || '').trim() && svgParent.children.length === 0 &&
                                    svgParent.tagName !== 'BUTTON' && !svgParent.closest('form')) {
                                    hideAndRemove(svgParent);
                                }
                            } else if (svgParent && (svgParent.innerText || '').trim().toLowerCase().indexOf('duckduckgo') !== -1) {
                                svgParent.dataset.arnaLogoDone = '1';
                                svgParent.innerHTML = '<span style="display:inline-flex;align-items:center;justify-content:center;gap:12px;font-family:sans-serif;font-weight:900;font-size:28px;letter-spacing:0.3px;color:#FFFFFF;">' + arnaSvgMark + '<span>Arna</span></span>';
                            } else {
                                svg.outerHTML = arnaSvgMark;
                            }
                        }
                    }

                    // 6. Clear any CSS background-image referencing DuckDuckGo / Dax icons
                    var bgEls = document.querySelectorAll('header *, nav *, form *, aside *, footer *, [class*="logo" i], [class*="promo" i], [class*="icon" i]');
                    for (var bi = 0; bi < bgEls.length; bi++) {
                        var bel = bgEls[bi];
                        if (!bel || !bel.isConnected || bel.closest('article') || bel.closest('[data-testid="result"]')) continue;
                        var bgImg = '';
                        try { bgImg = (window.getComputedStyle(bel).backgroundImage || '').toLowerCase(); } catch (_err) {}
                        if (bgImg && bgImg !== 'none' && /dax|duck|ddg|logo_homepage|duckduckgo\.com\/assets/.test(bgImg)) {
                            bel.style.setProperty('background-image', 'none', 'important');
                            if (!(bel.innerText || '').trim() && bel.children.length === 0) {
                                hideAndRemove(bel);
                            }
                        }
                    }

                    // 7. Localize Search UI Chrome & Inputs
                    var inputs = document.querySelectorAll('input[type="text"], input[type="search"]');
                    for (var ip = 0; ip < inputs.length; ip++) {
                        var inp = inputs[ip];
                        inp.setAttribute('dir', 'auto');
                        var ph = (inp.getAttribute('placeholder') || '').toLowerCase();
                        if (ph.indexOf('search') !== -1 || ph.indexOf('بخصوصية') !== -1) {
                            inp.setAttribute('placeholder', isAr ? 'ابحث في الويب...' : 'Search...');
                        }
                    }

                    if (isAr) {
                        var chromeBars = document.querySelectorAll('nav, [role="navigation"], [role="tablist"], [class*="zcm" i], [data-testid*="filter" i], [class*="filter" i]');
                        for (var b = 0; b < chromeBars.length; b++) {
                            if (chromeBars[b]) chromeBars[b].setAttribute('dir', 'rtl');
                        }
                        var uiEls = document.querySelectorAll('nav a, nav button, nav span, header a, header button, header span, [role="tab"], [role="button"], [role="menuitem"], [data-testid*="filter" i] span, [data-testid*="filter" i] button, [class*="dropdown" i] a, [class*="dropdown" i] span, button, a');
                        for (var u = 0; u < uiEls.length; u++) {
                            var uel = uiEls[u];
                            if (!uel || uel.dataset.arnaArDone === '1') continue;
                            if (uel.closest('article') || uel.closest('[data-testid="result"]') || uel.closest('[data-testid="about"]')) continue;
                            if (uel.children.length > 2) continue;
                            var rawText = (uel.textContent || '').trim();
                            var key = rawText.toLowerCase().replace(/\s+/g, ' ');
                            if (arUiMap[key]) {
                                uel.dataset.arnaArDone = '1';
                                var replacedTextNode = false;
                                for (var cn = 0; cn < uel.childNodes.length; cn++) {
                                    var ch = uel.childNodes[cn];
                                    if (ch.nodeType === 3 && ch.nodeValue && ch.nodeValue.trim().length > 0) {
                                        ch.nodeValue = arUiMap[key];
                                        replacedTextNode = true;
                                        break;
                                    }
                                }
                                if (!replacedTextNode && uel.children.length === 0) {
                                    uel.textContent = arUiMap[key];
                                }
                            }
                        }
                    }

                    // 8. Enforce clean spacing and order on search tabs
                    var tabContainers = document.querySelectorAll('#duckbar, #duckbar_static, .zcm__list, [role="tablist"], [data-testid="search-tabs"]');
                    for (var tc = 0; tc < tabContainers.length; tc++) {
                        var tabBox = tabContainers[tc];
                        if (!tabBox) continue;
                        tabBox.setAttribute('dir', isAr ? 'rtl' : 'ltr');
                        var tabChildren = tabBox.children;
                        for (var ti = 0; ti < tabChildren.length; ti++) {
                            var child = tabChildren[ti];
                            var label = (child.innerText || child.textContent || '').trim().toLowerCase();
                            var ord = 6;
                            if (/^(الكل|all|web)$/i.test(label)) ord = 1;
                            else if (/^(صور|الصور|images)$/i.test(label)) ord = 2;
                            else if (/^(فيديوهات|الفيديوهات|videos)$/i.test(label)) ord = 3;
                            else if (/^(الأخبار|أخبار|news)$/i.test(label)) ord = 4;
                            else if (/^(الخرائط|خرائط|maps)$/i.test(label)) ord = 5;
                            child.style.setProperty('order', String(ord), 'important');
                            child.style.setProperty('margin', '0', 'important');
                        }
                    }

                    // 9. Replace any remaining "DuckDuckGo" / "duckduckgo.com" text nodes outside results
                    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
                    var node;
                    while ((node = walker.nextNode())) {
                        var parent = node.parentElement;
                        if (!parent || parent.closest('article') || parent.closest('[data-testid="result"]')) continue;
                        if (node.nodeValue && /duckduckgo\.com|DuckDuckGo/i.test(node.nodeValue)) {
                            node.nodeValue = node.nodeValue
                                .replace(/duckduckgo\.com/gi, 'arna.com')
                                .replace(/DuckDuckGo/gi, 'Arna');
                        }
                    }

                    if (document.title && /duckduckgo\.com|DuckDuckGo/i.test(document.title)) {
                        document.title = document.title
                            .replace(/duckduckgo\.com/gi, 'arna.com')
                            .replace(/DuckDuckGo/gi, 'Arna');
                    }
                }

                applyArnaRebrand();
                setTimeout(applyArnaRebrand, 150);
                setTimeout(applyArnaRebrand, 450);
                setTimeout(applyArnaRebrand, 1000);
                if (!window.__arnaObserverAttached && document.body) {
                    window.__arnaObserverAttached = true;
                    var timer = null;
                    var obs = new MutationObserver(function() {
                        if (timer) return;
                        timer = setTimeout(function() {
                            timer = null;
                            applyArnaRebrand();
                        }, 80);
                    });
                    obs.observe(document.body, { childList: true, subtree: true });
                }
            } catch (e) {}
        })();
    """.trimIndent()
    view.evaluateJavascript(js, null)
}

private enum class BrowserActiveSheet {
    NONE,
    TOOLS,
    AI_ASSISTANT,
    TRANSLATE,
    BOOKMARKS,
    HISTORY,
    DOWNLOADS,
    SETTINGS
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun InAppBrowserScreen(
    viewModel: MainViewModel,
    initialUrl: String = ""
) {
    val context = LocalContext.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val coroutineScope = rememberCoroutineScope()

    val storageManager = remember { BrowserStorageManager(context) }
    val realDownloadStore = remember { com.example.data.downloads.RealDownloadStore(context) }
    val aiRepository: BrowserAiRepository = remember { PlaceholderBrowserAiRepository() }
    val appLanguage by viewModel.appLanguage.collectAsState()
    val defaultBrowserTarget by viewModel.defaultBrowserTarget.collectAsState()
    val defaultBrowserRoleLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { }

    var settingsState by remember {
        mutableStateOf(
            storageManager.loadSettings().copy(
                language = appLanguage,
                defaultBrowserTarget = defaultBrowserTarget
            )
        )
    }
    val strings = remember(settingsState.language) { browserStringsFor(settingsState.language) }
    val browserLayoutDirection = if (settingsState.language == BrowserLanguage.ARABIC) {
        LayoutDirection.Rtl
    } else {
        LayoutDirection.Ltr
    }

    LaunchedEffect(appLanguage, defaultBrowserTarget) {
        if (settingsState.language != appLanguage || settingsState.defaultBrowserTarget != defaultBrowserTarget) {
            val synced = settingsState.copy(
                language = appLanguage,
                defaultBrowserTarget = defaultBrowserTarget
            )
            settingsState = synced
            storageManager.saveSettings(synced)
        }
        syncSearchEngineLanguageCookies(appLanguage)
    }

    var bookmarks by remember { mutableStateOf(storageManager.loadBookmarks()) }
    var historyItems by remember { mutableStateOf(storageManager.loadHistory()) }
    var downloads by remember { mutableStateOf(storageManager.loadDownloads()) }

    var showStartPage by remember { mutableStateOf(initialUrl.isBlank()) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var webViewGeneration by remember { mutableIntStateOf(0) }
    var pendingLocalHtml by remember { mutableStateOf<Pair<String, String>?>(null) }

    val initialDisplayUrl = remember(initialUrl) {
        if (initialUrl.isBlank()) "about:blank" else BrowserSearchEngine.toArnaDisplayUrl(initialUrl)
    }
    var currentUrl by remember { mutableStateOf(initialDisplayUrl) }
    var inputUrlText by remember { mutableStateOf(if (initialUrl.isBlank()) "" else initialDisplayUrl) }
    var pageTitle by remember { mutableStateOf(strings.defaultWebTitle) }
    var loadingProgress by remember { mutableIntStateOf(0) }
    var isLoading by remember { mutableStateOf(false) }
    var canGoBack by remember { mutableStateOf(false) }
    var canGoForward by remember { mutableStateOf(false) }

    var activeSheet by remember { mutableStateOf(BrowserActiveSheet.NONE) }
    var showFindInPageBar by remember { mutableStateOf(false) }
    var findQuery by remember { mutableStateOf("") }

    var aiBusy by remember { mutableStateOf(false) }
    var aiResponse by remember { mutableStateOf<BrowserAiResponse?>(null) }
    var translateLanguage by remember { mutableStateOf("العربية") }
    var translateResult by remember { mutableStateOf<BrowserAiResponse?>(null) }

    val isCurrentBookmarked = remember(bookmarks, currentUrl, showStartPage) {
        !showStartPage && bookmarks.any { it.url.equals(currentUrl, ignoreCase = true) }
    }

    val lifecycleOwner = LocalLifecycleOwner.current
    val destroyedWebViews = remember { Collections.newSetFromMap(WeakHashMap<WebView, Boolean>()) }
    var lastCrashTimestamp by remember { mutableStateOf(0L) }

    fun safelyDestroyWebView(wv: WebView?) {
        if (wv == null || !destroyedWebViews.add(wv)) return
        try {
            wv.stopLoading()
            wv.onPause()
            wv.webChromeClient = null
            wv.webViewClient = WebViewClient()
            wv.setDownloadListener(null)
            wv.removeAllViews()
            (wv.parent as? ViewGroup)?.removeView(wv)
            wv.destroy()
        } catch (_: Exception) {
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_PAUSE -> webViewRef?.onPause()
                Lifecycle.Event.ON_RESUME -> webViewRef?.onResume()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    DisposableEffect(webViewGeneration) {
        onDispose {
            safelyDestroyWebView(webViewRef)
            webViewRef = null
        }
    }

    fun applyWebViewSettings(wv: WebView, config: BrowserSettingsConfig) {
        wv.settings.apply {
            javaScriptEnabled = config.javaScriptEnabled
            domStorageEnabled = !config.privateMode
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = true
            displayZoomControls = false
            textZoom = config.textZoomPercent
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = !config.blockPopups
            allowFileAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = if (config.privateMode) WebSettings.LOAD_NO_CACHE else WebSettings.LOAD_DEFAULT
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                safeBrowsingEnabled = false
                offscreenPreRaster = false
            }
            userAgentString = if (config.desktopMode) {
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
            } else {
                null
            }
        }
        runCatching {
            CookieManager.getInstance().setAcceptThirdPartyCookies(wv, !config.blockThirdPartyCookies)
        }
    }

    fun updateSettings(newConfig: BrowserSettingsConfig, reloadIfNeeded: Boolean = false) {
        val languageChanged = newConfig.language != settingsState.language
        val targetChanged = newConfig.defaultBrowserTarget != settingsState.defaultBrowserTarget
        settingsState = newConfig
        storageManager.saveSettings(newConfig)
        if (languageChanged) {
            viewModel.syncAppLanguage(newConfig.language)
            syncSearchEngineLanguageCookies(newConfig.language)
        }
        if (targetChanged) {
            viewModel.setDefaultBrowserTarget(newConfig.defaultBrowserTarget)
        }
        webViewRef?.let { wv ->
            applyWebViewSettings(wv, newConfig)
            if ((reloadIfNeeded || languageChanged) && !showStartPage) {
                val headers = BrowserSearchEngine.buildLanguageHeaders(newConfig.language)
                val rewritten = if (languageChanged) {
                    BrowserSearchEngine.rewriteSearchUrlForLanguage(currentUrl, newConfig.language)
                } else {
                    currentUrl
                }
                val displayRewritten = BrowserSearchEngine.toArnaDisplayUrl(rewritten)
                if (displayRewritten != currentUrl) {
                    currentUrl = displayRewritten
                    inputUrlText = displayRewritten
                }
                wv.loadUrl(BrowserSearchEngine.toSearchBackendUrl(displayRewritten), headers)
            }
        }
    }

    fun adjustZoom(delta: Int) {
        val next = (settingsState.textZoomPercent + delta).coerceIn(50, 200)
        updateSettings(settingsState.copy(textZoomPercent = next))
        Toast.makeText(context, "${strings.toastZoomLevel} $next%", Toast.LENGTH_SHORT).show()
    }

    fun executeLoadUrl(rawInput: String) {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return

        syncSearchEngineLanguageCookies(settingsState.language)
        val rawTarget = when {
            trimmed.startsWith("http://", ignoreCase = true) ||
                trimmed.startsWith("https://", ignoreCase = true) ->
                BrowserSearchEngine.rewriteSearchUrlForLanguage(trimmed, settingsState.language)
            trimmed.contains(".") && !trimmed.contains(" ") ->
                BrowserSearchEngine.rewriteSearchUrlForLanguage("https://$trimmed", settingsState.language)
            else -> settingsState.defaultEngine.buildSearchUrl(trimmed, settingsState.language)
        }
        val displayUrl = BrowserSearchEngine.toArnaDisplayUrl(rawTarget)
        val fetchUrl = BrowserSearchEngine.toSearchBackendUrl(displayUrl)

        val wasOnStartPage = showStartPage
        pendingLocalHtml = null
        inputUrlText = displayUrl
        currentUrl = displayUrl
        showStartPage = false
        if (!wasOnStartPage) {
            webViewRef?.loadUrl(fetchUrl, BrowserSearchEngine.buildLanguageHeaders(settingsState.language))
        }
        keyboardController?.hide()
    }

    LaunchedEffect(initialUrl) {
        if (initialUrl.isNotBlank() && initialUrl != currentUrl) {
            executeLoadUrl(initialUrl)
        }
    }

    fun openSavedLocalHtml(filePath: String, title: String) {
        try {
            val html = File(filePath).readText(Charsets.UTF_8)
            val wasOnStartPage = showStartPage
            pendingLocalHtml = html to title
            pageTitle = title
            currentUrl = "local://$title"
            inputUrlText = title
            showStartPage = false
            if (!wasOnStartPage) {
                webViewRef?.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
            }
        } catch (_: Exception) {
            Toast.makeText(context, strings.toastOpenSavedFailed, Toast.LENGTH_SHORT).show()
        }
    }

    suspend fun extractVisiblePageText(): String = suspendCancellableCoroutine { cont ->
        val wv = webViewRef
        if (wv == null || showStartPage) {
            cont.resume("")
            return@suspendCancellableCoroutine
        }
        try {
            wv.evaluateJavascript("(function(){ return document.body ? document.body.innerText : ''; })();") { raw ->
                val decoded = try {
                    if (raw == null || raw == "null") "" else JSONTokener(raw).nextValue().toString()
                } catch (_: Exception) {
                    raw?.trim('"') ?: ""
                }
                if (cont.isActive) cont.resume(decoded)
            }
        } catch (_: Exception) {
            if (cont.isActive) cont.resume("")
        }
    }

    fun downloadCurrentPageHtml() {
        val wv = webViewRef
        if (wv == null || showStartPage) {
            Toast.makeText(context, strings.toastOpenWebpageFirstToDownload, Toast.LENGTH_SHORT).show()
            return
        }
        wv.evaluateJavascript("(function(){ return document.documentElement ? document.documentElement.outerHTML : ''; })();") { raw ->
            val html = try {
                if (raw == null || raw == "null") "" else JSONTokener(raw).nextValue().toString()
            } catch (_: Exception) {
                ""
            }
            if (html.isNotBlank()) {
                storageManager.saveHtmlPageLocally(pageTitle, currentUrl, html, settingsState.language)
                    .onSuccess { updated ->
                        downloads = updated
                        Toast.makeText(context, strings.toastPageDownloaded, Toast.LENGTH_SHORT).show()
                    }
                    .onFailure {
                        Toast.makeText(context, strings.toastDownloadFailed, Toast.LENGTH_SHORT).show()
                    }
            } else {
                Toast.makeText(context, strings.toastExtractFailed, Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun copyCurrentUrl() {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("URL", currentUrl))
        Toast.makeText(context, strings.toastCopied, Toast.LENGTH_SHORT).show()
    }

    fun shareCurrentUrl() {
        val sendIntent = Intent().apply {
            action = Intent.ACTION_SEND
            putExtra(Intent.EXTRA_TEXT, currentUrl)
            type = "text/plain"
        }
        context.startActivity(Intent.createChooser(sendIntent, strings.shareTitle))
    }

    fun openInExternalBrowser() {
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(currentUrl)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(context, strings.toastExternalFailed, Toast.LENGTH_SHORT).show()
        }
    }

    BackHandler {
        when {
            showFindInPageBar -> {
                showFindInPageBar = false
                findQuery = ""
                webViewRef?.clearMatches()
            }
            !showStartPage && webViewRef?.canGoBack() == true -> {
                webViewRef?.goBack()
            }
            !showStartPage -> {
                showStartPage = true
                inputUrlText = ""
            }
            else -> {
                viewModel.navigateBack()
            }
        }
    }

    CompositionLocalProvider(LocalLayoutDirection provides browserLayoutDirection) {
    Scaffold(
        containerColor = Color(0xFF0A0D14),
        contentWindowInsets = WindowInsets(0, 0, 0, 0)
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .statusBarsPadding()
                .navigationBarsPadding()
        ) {
            // Quick Find In Page Bar
            AnimatedVisibility(visible = showFindInPageBar && !showStartPage) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF1A2033))
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    OutlinedTextField(
                        value = findQuery,
                        onValueChange = { q ->
                            findQuery = q
                            if (q.isNotBlank()) webViewRef?.findAllAsync(q) else webViewRef?.clearMatches()
                        },
                        placeholder = { Text(strings.findInPageHint, fontSize = 11.sp, color = TextSecondary) },
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Color(0xFF0E121D),
                            unfocusedContainerColor = Color(0xFF0E121D),
                            focusedBorderColor = PrimaryCyan,
                            unfocusedBorderColor = Color(0xFF2E3650),
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary
                        )
                    )
                    IconButton(onClick = { webViewRef?.findNext(false) }) {
                        Icon(Icons.Default.KeyboardArrowUp, contentDescription = strings.previousMatch, tint = Color.White)
                    }
                    IconButton(onClick = { webViewRef?.findNext(true) }) {
                        Icon(Icons.Default.KeyboardArrowDown, contentDescription = strings.nextMatch, tint = Color.White)
                    }
                    IconButton(
                        onClick = {
                            showFindInPageBar = false
                            findQuery = ""
                            webViewRef?.clearMatches()
                        }
                    ) {
                        Icon(Icons.Default.Close, contentDescription = strings.closeSearch, tint = TextSecondary)
                    }
                }
            }

            // Loading Progress Bar
            if (!showStartPage && isLoading && loadingProgress in 1..99) {
                LinearProgressIndicator(
                    progress = { loadingProgress / 100f },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(2.5.dp),
                    color = if (settingsState.privateMode) AccentPurple else PrimaryCyan,
                    trackColor = Color.Transparent
                )
            }

            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
            ) {
            if (showStartPage) {
                // ================= SLEEK ARNA START INTERFACE (SCREENSHOT LAYOUT) =================
                var startQuery by remember { mutableStateOf("") }
                var startAiMode by remember { mutableStateOf(false) }

                fun submitStartInput() {
                    val q = startQuery.trim()
                    if (q.isEmpty()) {
                        if (startAiMode) {
                            activeSheet = BrowserActiveSheet.AI_ASSISTANT
                        }
                        return
                    }
                    if (startAiMode) {
                        activeSheet = BrowserActiveSheet.AI_ASSISTANT
                        keyboardController?.hide()
                        coroutineScope.launch {
                            aiBusy = true
                            aiResponse = aiRepository.askAssistant(
                                prompt = q,
                                pageTitle = strings.defaultWebTitle,
                                pageUrl = currentUrl,
                                pageExcerpt = "",
                                language = settingsState.language
                            )
                            aiBusy = false
                        }
                    } else {
                        executeLoadUrl(q)
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xFF0C0E13))
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(18.dp)
                ) {
                    // Top Canvas Bar: Language Switcher + Top-Right ✨ Arna ai & ☰ Tools
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // 1-Tap Arabic / English Switcher Pill
                        Surface(
                            color = Color(0xFF171A22),
                            shape = RoundedCornerShape(20.dp),
                            border = BorderStroke(1.dp, Color(0xFF2A2F3D)),
                            modifier = Modifier.testTag("browser_start_lang_toggle")
                        ) {
                            Row(
                                modifier = Modifier.padding(3.dp),
                                horizontalArrangement = Arrangement.spacedBy(2.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                BrowserLanguage.entries.forEach { lang ->
                                    val selected = settingsState.language == lang
                                    Surface(
                                        onClick = { updateSettings(settingsState.copy(language = lang)) },
                                        shape = RoundedCornerShape(16.dp),
                                        color = if (selected) PrimaryCyan.copy(alpha = 0.22f) else Color.Transparent,
                                        modifier = Modifier.testTag(
                                            if (lang == BrowserLanguage.ARABIC) "start_lang_ar" else "start_lang_en"
                                        )
                                    ) {
                                        Text(
                                            text = lang.nativeLabel,
                                            color = if (selected) PrimaryCyan else TextSecondary,
                                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                            fontSize = 11.sp,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                        )
                                    }
                                }
                            }
                        }

                        // Tools ☰ Menu button (Image 6: duplicate Arna ai button removed from canvas header)
                        IconButton(
                            onClick = { activeSheet = BrowserActiveSheet.TOOLS },
                            modifier = Modifier
                                .size(40.dp)
                                .testTag("start_canvas_menu_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Menu,
                                contentDescription = strings.browserToolsDesc,
                                tint = Color(0xFFD1D5DB),
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    // Centered Custom Arna Logo + "Arna" Title
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.ic_arna_logo),
                            contentDescription = strings.browserName,
                            modifier = Modifier
                                .size(62.dp)
                                .clip(CircleShape)
                        )
                        Spacer(modifier = Modifier.width(12.dp))
                        Text(
                            text = strings.browserName,
                            color = Color.White,
                            fontWeight = FontWeight.Black,
                            fontSize = 30.sp,
                            letterSpacing = 0.5.sp
                        )
                    }

                    // Centered Segmented Toggle: [ 🔍 Search | ✨ Arna ai ]
                    Box(
                        modifier = Modifier.fillMaxWidth(),
                        contentAlignment = Alignment.Center
                    ) {
                        Surface(
                            color = Color(0xFF1B1E26),
                            shape = RoundedCornerShape(24.dp),
                            border = BorderStroke(1.dp, Color(0xFF2A2E3B))
                        ) {
                            Row(
                                modifier = Modifier.padding(4.dp),
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                // Search Tab
                                Surface(
                                    onClick = { startAiMode = false },
                                    shape = RoundedCornerShape(20.dp),
                                    color = if (!startAiMode) Color(0xFF2D323E) else Color.Transparent,
                                    modifier = Modifier.testTag("start_mode_search")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 9.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Search,
                                            contentDescription = strings.searchTabLabel,
                                            tint = if (!startAiMode) Color.White else TextSecondary,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Text(
                                            text = strings.searchTabLabel,
                                            color = if (!startAiMode) Color.White else TextSecondary,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 13.sp
                                        )
                                    }
                                }

                                // Arna ai Tab
                                Surface(
                                    onClick = { startAiMode = true },
                                    shape = RoundedCornerShape(20.dp),
                                    color = if (startAiMode) Color(0xFF2D323E) else Color.Transparent,
                                    modifier = Modifier.testTag("start_mode_ai")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 9.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.AutoAwesome,
                                            contentDescription = strings.aiTabLabel,
                                            tint = if (startAiMode) AccentAmber else AccentAmber.copy(alpha = 0.85f),
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Text(
                                            text = strings.aiTabLabel,
                                            color = if (startAiMode) Color.White else Color(0xFFE5E7EB),
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 13.sp
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Rounded Dark Pill Input ("Search privately" / "Ask Arna ai anything...")
                    Surface(
                        color = Color(0xFF24272F),
                        shape = RoundedCornerShape(28.dp),
                        border = BorderStroke(
                            1.dp,
                            if (startAiMode) AccentPurple.copy(alpha = 0.5f) else Color(0xFF323642)
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(horizontal = 18.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                modifier = Modifier.weight(1f),
                                contentAlignment = Alignment.CenterStart
                            ) {
                                if (startQuery.isEmpty()) {
                                    Text(
                                        text = if (startAiMode) strings.askArnaAiHint else strings.searchPrivatelyHint,
                                        color = Color(0xFF9CA3AF),
                                        fontSize = 14.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                BasicTextField(
                                    value = startQuery,
                                    onValueChange = { startQuery = it },
                                    singleLine = true,
                                    textStyle = TextStyle(
                                        color = Color.White,
                                        fontSize = 14.sp
                                    ),
                                    cursorBrush = SolidColor(if (startAiMode) AccentPurple else PrimaryCyan),
                                    keyboardOptions = KeyboardOptions(
                                        imeAction = ImeAction.Search
                                    ),
                                    keyboardActions = KeyboardActions(
                                        onSearch = { submitStartInput() }
                                    ),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .testTag("start_search_input")
                                )
                            }

                            if (startQuery.isNotEmpty()) {
                                IconButton(
                                    onClick = { startQuery = "" },
                                    modifier = Modifier.size(32.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Clear,
                                        contentDescription = strings.clear,
                                        tint = Color(0xFF9CA3AF),
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            }

                            IconButton(
                                onClick = { submitStartInput() },
                                modifier = Modifier
                                    .size(40.dp)
                                    .testTag("start_search_submit_button")
                            ) {
                                Icon(
                                    imageVector = if (startAiMode) Icons.Default.AutoAwesome else Icons.Default.Search,
                                    contentDescription = if (startAiMode) strings.aiSend else strings.searchTabLabel,
                                    tint = if (startAiMode) AccentPurple else Color(0xFF9CA3AF),
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }
                    }

                    // Tagline: "Protection. Privacy. Peace of mind."
                    Text(
                        text = strings.taglineText,
                        color = Color(0xFFE5E7EB),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 6.dp, bottom = 8.dp)
                    )

                    // User's Own Saved Pages (Bookmarks) if any
                    if (bookmarks.isNotEmpty()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(strings.savedPagesTitle, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text(
                                text = strings.viewAll,
                                color = PrimaryCyan,
                                fontSize = 12.sp,
                                modifier = Modifier.clickable { activeSheet = BrowserActiveSheet.BOOKMARKS }
                            )
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            bookmarks.take(4).forEach { bm ->
                                Surface(
                                    onClick = { executeLoadUrl(bm.url) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = Color(0xFF141A2C),
                                    border = BorderStroke(1.dp, Color(0xFF252D46)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(12.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(Icons.Default.Bookmark, contentDescription = null, tint = AccentAmber, modifier = Modifier.size(18.dp))
                                        Spacer(modifier = Modifier.width(10.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(bm.title, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            Text(BrowserSearchEngine.toArnaDisplayUrl(bm.url), color = TextSecondary, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Recent History Preview if any
                    if (historyItems.isNotEmpty()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(strings.recentHistoryTitle, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text(
                                text = strings.manageHistory,
                                color = PrimaryCyan,
                                fontSize = 12.sp,
                                modifier = Modifier.clickable { activeSheet = BrowserActiveSheet.HISTORY }
                            )
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            historyItems.take(3).forEach { entry ->
                                Surface(
                                    onClick = { executeLoadUrl(entry.url) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = Color(0xFF141A2C),
                                    border = BorderStroke(1.dp, Color(0xFF252D46)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(12.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(Icons.Default.History, contentDescription = null, tint = Color(0xFFF97316), modifier = Modifier.size(18.dp))
                                        Spacer(modifier = Modifier.width(10.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(entry.title, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            Text(BrowserSearchEngine.toArnaDisplayUrl(entry.url), color = TextSecondary, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                // ================= HARDENED WEBVIEW RENDERER =================
                key(webViewGeneration) {
                    AndroidView(
                        factory = { ctx ->
                            WebView(ctx).apply {
                                if (isEmulatorEnvironment()) {
                                    setLayerType(View.LAYER_TYPE_SOFTWARE, null)
                                }
                                applyWebViewSettings(this, settingsState)

                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)
                                }

                                setDownloadListener { dlUrl, _, contentDisposition, mimeType, _ ->
                                    val autoCategory = com.example.data.downloads.RealDownloadStore.detectCategory(
                                        url = dlUrl,
                                        contentType = mimeType,
                                        fileName = contentDisposition
                                    )
                                    realDownloadStore.startRealDownload(
                                        url = dlUrl,
                                        category = autoCategory
                                    )
                                        .onSuccess { record ->
                                            Toast.makeText(ctx, strings.toastDownloadStarted, Toast.LENGTH_SHORT).show()
                                            coroutineScope.launch {
                                                realDownloadStore.streamDirectHttpDownload(
                                                    recordId = record.id,
                                                    url = record.originalUrl,
                                                    fileName = record.fileName
                                                ) { _, _ -> }
                                            }
                                        }
                                        .onFailure {
                                            Toast.makeText(ctx, strings.toastDownloadStartFailed, Toast.LENGTH_SHORT).show()
                                        }
                                }

                                webViewClient = object : WebViewClient() {
                                    override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                                        super.onPageStarted(view, url, favicon)
                                        isLoading = true
                                        url?.let {
                                            if (!it.startsWith("data:")) {
                                                val displayUrl = BrowserSearchEngine.toArnaDisplayUrl(it)
                                                currentUrl = displayUrl
                                                inputUrlText = displayUrl
                                            }
                                        }
                                        canGoBack = view?.canGoBack() ?: false
                                        canGoForward = view?.canGoForward() ?: false
                                    }

                                    override fun onPageCommitVisible(view: WebView?, url: String?) {
                                        super.onPageCommitVisible(view, url)
                                        if (settingsState.javaScriptEnabled) {
                                            rebrandSearchEnginePage(view, url, settingsState.language)
                                        }
                                    }

                                    override fun onPageFinished(view: WebView?, url: String?) {
                                        super.onPageFinished(view, url)
                                        isLoading = false
                                        if (settingsState.javaScriptEnabled) {
                                            rebrandSearchEnginePage(view, url, settingsState.language)
                                        }
                                        val rawTitle = view?.title?.takeIf { it.isNotBlank() }
                                        val finalTitle = rawTitle?.replace("DuckDuckGo", "Arna", ignoreCase = true) ?: pageTitle
                                        pageTitle = finalTitle
                                        canGoBack = view?.canGoBack() ?: false
                                        canGoForward = view?.canGoForward() ?: false

                                        if (!url.isNullOrBlank() && url != "about:blank" && !url.startsWith("data:")) {
                                            val displayUrl = BrowserSearchEngine.toArnaDisplayUrl(url)
                                            currentUrl = displayUrl
                                            inputUrlText = displayUrl
                                            if (!settingsState.privateMode) {
                                                historyItems = storageManager.addHistoryEntry(finalTitle, displayUrl)
                                            }
                                        }
                                    }

                                    override fun shouldInterceptRequest(
                                        view: WebView?,
                                        request: WebResourceRequest?
                                    ): WebResourceResponse? {
                                        val reqUrl = request?.url?.toString().orEmpty()
                                        if (isBlockedDuckAssetRequest(reqUrl)) {
                                            return WebResourceResponse("image/png", "UTF-8", ByteArrayInputStream(ByteArray(0)))
                                        }
                                        return super.shouldInterceptRequest(view, request)
                                    }

                                    override fun shouldOverrideUrlLoading(
                                        view: WebView?,
                                        request: WebResourceRequest?
                                    ): Boolean {
                                        val urlStr = request?.url?.toString() ?: return false
                                        if (isBlockedDuckPromoUrl(urlStr)) {
                                            return true
                                        }
                                        if (urlStr.startsWith("arna://open-ai", ignoreCase = true)) {
                                            activeSheet = BrowserActiveSheet.AI_ASSISTANT
                                            return true
                                        }
                                        return if (urlStr.startsWith("http://", ignoreCase = true) ||
                                            urlStr.startsWith("https://", ignoreCase = true)
                                        ) {
                                            false
                                        } else {
                                            try {
                                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(urlStr))
                                                ctx.startActivity(intent)
                                                true
                                            } catch (_: Exception) {
                                                true
                                            }
                                        }
                                    }

                                    override fun onRenderProcessGone(
                                        view: WebView?,
                                        detail: RenderProcessGoneDetail?
                                    ): Boolean {
                                        if (webViewRef === view) {
                                            webViewRef = null
                                        }
                                        safelyDestroyWebView(view)
                                        isLoading = false
                                        val now = System.currentTimeMillis()
                                        val rapidCrash = (now - lastCrashTimestamp) < 5_000L
                                        lastCrashTimestamp = now
                                        if (rapidCrash) {
                                            showStartPage = true
                                            inputUrlText = ""
                                        } else {
                                            webViewGeneration++
                                        }
                                        Toast.makeText(
                                            ctx,
                                            strings.toastRendererRecovered,
                                            Toast.LENGTH_SHORT
                                        ).show()
                                        return true
                                    }

                                    override fun onReceivedError(
                                        view: WebView?,
                                        request: WebResourceRequest?,
                                        error: WebResourceError?
                                    ) {
                                        super.onReceivedError(view, request, error)
                                        if (request?.isForMainFrame == true) {
                                            isLoading = false
                                        }
                                    }
                                }

                                webChromeClient = object : WebChromeClient() {
                                    override fun onProgressChanged(view: WebView?, newProgress: Int) {
                                        super.onProgressChanged(view, newProgress)
                                        loadingProgress = newProgress
                                        isLoading = newProgress < 100
                                        canGoBack = view?.canGoBack() ?: false
                                        canGoForward = view?.canGoForward() ?: false
                                        if (newProgress >= 35 && settingsState.javaScriptEnabled) {
                                            rebrandSearchEnginePage(view, view?.url, settingsState.language)
                                        }
                                    }

                                    override fun onReceivedTitle(view: WebView?, title: String?) {
                                        super.onReceivedTitle(view, title)
                                        if (!title.isNullOrBlank()) {
                                            pageTitle = title.replace("DuckDuckGo", "Arna", ignoreCase = true)
                                        }
                                    }
                                }

                                syncSearchEngineLanguageCookies(settingsState.language)
                                val localSnap = pendingLocalHtml
                                if (localSnap != null) {
                                    loadDataWithBaseURL(null, localSnap.first, "text/html", "UTF-8", null)
                                } else if (currentUrl.isNotBlank() && currentUrl != "about:blank") {
                                    loadUrl(
                                        BrowserSearchEngine.toSearchBackendUrl(currentUrl),
                                        BrowserSearchEngine.buildLanguageHeaders(settingsState.language)
                                    )
                                }
                                webViewRef = this
                            }
                        },
                        update = { webView ->
                            webViewRef = webView
                            if (webView.settings.textZoom != settingsState.textZoomPercent) {
                                webView.settings.textZoom = settingsState.textZoomPercent
                            }
                        },
                        onRelease = { webView ->
                            if (webViewRef === webView) {
                                webViewRef = null
                            }
                            safelyDestroyWebView(webView)
                        },
                        modifier = Modifier.fillMaxSize()
                    )
                }
            }
            }
        }
    }

    // ================= MODAL SHEETS =================
    when (activeSheet) {
        BrowserActiveSheet.TOOLS -> {
            BrowserToolsMenuSheet(
                strings = strings,
                language = settingsState.language,
                onChangeLanguage = { lang ->
                    updateSettings(settingsState.copy(language = lang))
                },
                isOnStartPage = showStartPage,
                canGoBack = canGoBack,
                canGoForward = canGoForward,
                isBookmarked = isCurrentBookmarked,
                isDesktopMode = settingsState.desktopMode,
                zoomPercent = settingsState.textZoomPercent,
                historyCount = historyItems.size,
                bookmarksCount = bookmarks.size,
                downloadsCount = downloads.size,
                onDismiss = { activeSheet = BrowserActiveSheet.NONE },
                onGoBack = { webViewRef?.goBack() },
                onGoForward = { webViewRef?.goForward() },
                onOpenAi = { activeSheet = BrowserActiveSheet.AI_ASSISTANT },
                onOpenTranslate = { activeSheet = BrowserActiveSheet.TRANSLATE },
                onToggleBookmark = {
                    if (showStartPage) {
                        Toast.makeText(context, strings.toastOpenWebpageFirstToSave, Toast.LENGTH_SHORT).show()
                    } else {
                        val (updated, added) = storageManager.toggleBookmark(pageTitle, currentUrl)
                        bookmarks = updated
                        Toast.makeText(context, if (added) strings.toastSavedAdded else strings.toastSavedRemoved, Toast.LENGTH_SHORT).show()
                    }
                },
                onDownloadCurrentPage = { downloadCurrentPageHtml() },
                onOpenDownloads = {
                    downloads = storageManager.refreshDownloadStatuses()
                    activeSheet = BrowserActiveSheet.DOWNLOADS
                },
                onOpenHistory = { activeSheet = BrowserActiveSheet.HISTORY },
                onOpenBookmarks = { activeSheet = BrowserActiveSheet.BOOKMARKS },
                onOpenFindInPage = { showFindInPageBar = true },
                onToggleDesktopMode = {
                    updateSettings(settingsState.copy(desktopMode = !settingsState.desktopMode), reloadIfNeeded = true)
                },
                onZoomOut = { adjustZoom(-10) },
                onZoomIn = { adjustZoom(10) },
                onZoomReset = {
                    updateSettings(settingsState.copy(textZoomPercent = 100))
                    Toast.makeText(context, strings.toastZoomReset, Toast.LENGTH_SHORT).show()
                },
                onCopyUrl = { copyCurrentUrl() },
                onShareUrl = { shareCurrentUrl() },
                onOpenExternal = { openInExternalBrowser() },
                onOpenSettings = { activeSheet = BrowserActiveSheet.SETTINGS }
            )
        }

        BrowserActiveSheet.AI_ASSISTANT -> {
            BrowserAiAssistantSheet(
                strings = strings,
                language = settingsState.language,
                pageTitle = pageTitle,
                pageUrl = currentUrl,
                isOnStartPage = showStartPage,
                isLoading = aiBusy,
                aiResponse = aiResponse,
                aiNoticeText = aiRepository.statusNotice(settingsState.language),
                onDismiss = { activeSheet = BrowserActiveSheet.NONE },
                onRunTask = { mode, prompt, sourceToEdit ->
                    coroutineScope.launch {
                        aiBusy = true
                        val excerpt = extractVisiblePageText()
                        aiResponse = aiRepository.runUniversalTask(
                            mode = mode,
                            prompt = prompt,
                            sourceContentToEdit = sourceToEdit,
                            pageTitle = pageTitle,
                            pageUrl = currentUrl,
                            pageExcerpt = excerpt,
                            language = settingsState.language
                        )
                        aiBusy = false
                    }
                },
                onSummarizePage = {
                    coroutineScope.launch {
                        aiBusy = true
                        val text = extractVisiblePageText()
                        aiResponse = aiRepository.summarizePage(
                            pageTitle = pageTitle,
                            pageUrl = currentUrl,
                            pageText = text,
                            language = settingsState.language
                        )
                        aiBusy = false
                    }
                },
                onOpenTranslateSheet = {
                    activeSheet = BrowserActiveSheet.TRANSLATE
                }
            )
        }

        BrowserActiveSheet.TRANSLATE -> {
            BrowserTranslateSheet(
                strings = strings,
                language = settingsState.language,
                pageTitle = if (showStartPage) strings.defaultWebTitle else pageTitle,
                selectedLanguage = translateLanguage,
                onLanguageSelected = { translateLanguage = it },
                isLoading = aiBusy,
                translationResult = translateResult,
                aiNoticeText = aiRepository.statusNotice(settingsState.language),
                onTranslateNow = {
                    coroutineScope.launch {
                        aiBusy = true
                        val text = extractVisiblePageText()
                        translateResult = aiRepository.translatePage(
                            pageTitle = if (showStartPage) strings.defaultWebTitle else pageTitle,
                            pageText = text,
                            targetLanguage = translateLanguage,
                            language = settingsState.language
                        )
                        aiBusy = false
                    }
                },
                onDismiss = { activeSheet = BrowserActiveSheet.NONE }
            )
        }

        BrowserActiveSheet.BOOKMARKS -> {
            BrowserBookmarksSheet(
                strings = strings,
                language = settingsState.language,
                bookmarks = bookmarks,
                onOpenUrl = { url -> executeLoadUrl(url) },
                onDeleteBookmark = { id -> bookmarks = storageManager.removeBookmark(id) },
                onDismiss = { activeSheet = BrowserActiveSheet.NONE }
            )
        }

        BrowserActiveSheet.HISTORY -> {
            BrowserHistorySheet(
                strings = strings,
                language = settingsState.language,
                historyItems = historyItems,
                onOpenUrl = { url -> executeLoadUrl(url) },
                onDeleteItem = { id -> historyItems = storageManager.removeHistoryEntry(id) },
                onClearAll = {
                    historyItems = storageManager.clearHistory()
                    Toast.makeText(context, strings.toastHistoryCleared, Toast.LENGTH_SHORT).show()
                },
                onDismiss = { activeSheet = BrowserActiveSheet.NONE }
            )
        }

        BrowserActiveSheet.DOWNLOADS -> {
            BrowserDownloadsSheet(
                strings = strings,
                language = settingsState.language,
                downloads = downloads,
                onOpenUrl = { url -> executeLoadUrl(url) },
                onOpenLocalHtml = { path, title -> openSavedLocalHtml(path, title) },
                onDeleteItem = { id -> downloads = storageManager.removeDownloadOperation(id) },
                onClearAll = { downloads = storageManager.clearDownloads() },
                onOpenMediaDownloader = { viewModel.navigateTo(AppScreen.MediaDownloader) },
                onDismiss = { activeSheet = BrowserActiveSheet.NONE }
            )
        }

        BrowserActiveSheet.SETTINGS -> {
            BrowserSettingsSheet(
                strings = strings,
                settings = settingsState,
                onUpdateSettings = { updated ->
                    val shouldReload = updated.desktopMode != settingsState.desktopMode ||
                        updated.javaScriptEnabled != settingsState.javaScriptEnabled
                    updateSettings(updated, reloadIfNeeded = shouldReload)
                },
                onOpenSystemDefaultBrowserSettings = {
                    runCatching {
                        defaultBrowserRoleLauncher.launch(viewModel.createSystemDefaultBrowserIntent(context))
                    }.onFailure {
                        runCatching {
                            defaultBrowserRoleLauncher.launch(
                                Intent(android.provider.Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS)
                            )
                        }
                    }
                },
                onClearCacheAndCookies = {
                    webViewRef?.clearCache(true)
                    CookieManager.getInstance().removeAllCookies(null)
                    WebStorage.getInstance().deleteAllData()
                    Toast.makeText(context, strings.toastCacheCleared, Toast.LENGTH_SHORT).show()
                },
                onClearHistory = {
                    historyItems = storageManager.clearHistory()
                    Toast.makeText(context, strings.toastHistoryCleared, Toast.LENGTH_SHORT).show()
                },
                onDismiss = { activeSheet = BrowserActiveSheet.NONE }
            )
        }

        BrowserActiveSheet.NONE -> Unit
    }
    }
}
