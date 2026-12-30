import React from 'react';
import { X } from 'lucide-react';
import { FloatingAppPopupOverlay } from './components/FloatingAppPopupOverlay';
import { FloatingVideoOverlay } from './components/FloatingVideoOverlay';
import { SideNavDrawer } from './components/SideNavDrawer';
import { ShortcutStyledCircleAvatar } from './components/ShortcutIcon';
import { WALLPAPER_PRESET_GRADIENTS } from './data/offlineData';
import { AlertsStudioScreen } from './screens/AlertsStudioScreen';
import { AllWidgetsScreen } from './screens/AllWidgetsScreen';
import { AppConverterScreen } from './screens/AppConverterScreen';
import { AudioPlayerScreen } from './screens/AudioPlayerScreen';
import { CleanerScreen } from './screens/CleanerScreen';
import { ControlCenterFloatingOverlay, ControlCenterScreen } from './screens/ControlCenterScreen';
import { HiddenAppsVaultScreen } from './screens/HiddenAppsVaultScreen';
import { HomeScreen } from './screens/HomeScreen';
import { IconChangerScreen } from './screens/IconChangerScreen';
import { InAppBrowserScreen } from './screens/InAppBrowserScreen';
import { KeyboardStudioScreen } from './screens/KeyboardStudioScreen';
import { MediaDownloaderScreen } from './screens/MediaDownloaderScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ShortcutsStudioScreen } from './screens/ShortcutsStudioScreen';
import { VideoPlayerScreen } from './screens/VideoPlayerScreen';
import { WallpaperStudioScreen } from './screens/WallpaperStudioScreen';
import { WidgetEditorScreen } from './screens/WidgetEditorScreen';
import { WidgetImportScreen } from './screens/WidgetImportScreen';
import { AppProvider, useApp } from './store/AppContext';

const AppShell: React.FC = () => {
  const {
    currentScreen,
    wallpaper,
    notificationShortcutsEnabled,
    pinnedNotificationShortcuts,
    shortcuts,
    launchAppShortcut,
    toastMessage,
    clearToast,
  } = useApp();

  const gradientPreset = WALLPAPER_PRESET_GRADIENTS[wallpaper.presetIndex] ?? WALLPAPER_PRESET_GRADIENTS[0];

  const quickBarShortcuts = shortcuts.filter((s) => {
    if (s.isHidden) return false;
    if (pinnedNotificationShortcuts.length > 0) return pinnedNotificationShortcuts.includes(s.id);
    return s.isActive;
  });

  const renderScreen = () => {
    switch (currentScreen.name) {
      case 'Home':
        return <HomeScreen />;
      case 'AllWidgets':
        return <AllWidgetsScreen />;
      case 'Editor':
        return (
          <WidgetEditorScreen
            widgetId={currentScreen.widgetId}
            baseTemplate={currentScreen.baseTemplate}
          />
        );
      case 'Import':
        return <WidgetImportScreen />;
      case 'ShortcutsStudio':
        return <ShortcutsStudioScreen />;
      case 'AlertsStudio':
        return <AlertsStudioScreen />;
      case 'WallpaperStudio':
        return <WallpaperStudioScreen />;
      case 'VideoPlayer':
        return (
          <VideoPlayerScreen
            initialVideoUri={currentScreen.videoUri}
            initialVideoTitle={currentScreen.videoTitle}
          />
        );
      case 'AudioPlayer':
        return <AudioPlayerScreen />;
      case 'SecurityScanner':
        return <CleanerScreen initialTab="security" />;
      case 'Cleaner':
        return <CleanerScreen />;
      case 'IconChanger':
        return <IconChangerScreen />;
      case 'ControlCenter':
        return <ControlCenterScreen />;
      case 'KeyboardStudio':
        return <KeyboardStudioScreen />;
      case 'AppConverter':
        return <AppConverterScreen />;
      case 'MediaDownloader':
        return (
          <MediaDownloaderScreen
            initialUrl={currentScreen.initialUrl}
            autoInspect={currentScreen.autoInspect}
          />
        );
      case 'InAppBrowser':
        return (
          <InAppBrowserScreen
            initialUrl={currentScreen.initialUrl}
            initialTitle={currentScreen.title}
          />
        );
      case 'HiddenAppsVault':
        return <HiddenAppsVaultScreen />;
      case 'Settings':
        return <SettingsScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <div className="relative min-h-screen w-full text-[#F1F5F9]">
      {/* Global Wallpaper Backdrop */}
      <div
        className="fixed inset-0 -z-20 pointer-events-none"
        style={{
          background:
            wallpaper.type === 'SOLID_DARK'
              ? '#05070B'
              : `linear-gradient(160deg, ${gradientPreset.colors.join(', ')})`,
        }}
      >
        {wallpaper.type === 'EXTERNAL_IMAGE' && wallpaper.customImageUri && (
          <img
            src={wallpaper.customImageUri}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            style={{ filter: wallpaper.blurRadius > 0 ? `blur(${wallpaper.blurRadius}px)` : undefined }}
          />
        )}
        <div
          className="absolute inset-0 bg-black"
          style={{ opacity: Math.min(0.85, Math.max(0.08, wallpaper.dimLevel)) }}
        />
      </div>

      {/* Persistent Quick Shortcuts Bar (hidden on Home screen to remove shortcut info clutter) */}
      {notificationShortcutsEnabled &&
        quickBarShortcuts.length > 0 &&
        currentScreen.name !== 'VideoPlayer' &&
        currentScreen.name !== 'Home' && (
          <div className="bg-[#0E1320]/95 border-b border-white/10 px-4 sm:px-6 lg:px-8 py-1.5">
            <div className="w-full flex items-center gap-2.5 overflow-x-auto">
              {quickBarShortcuts.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => launchAppShortcut(s)}
                  title={s.customLabel || s.name}
                  aria-label={s.customLabel || s.name}
                  className="p-1 rounded-full bg-[#35363A] hover:bg-[#414348] shrink-0 cursor-pointer transition"
                >
                  <ShortcutStyledCircleAvatar
                    iconColor={s.iconColor}
                    iconSymbol={s.iconSymbol}
                    iconStyle={s.iconStyle}
                    iconShape="ROUND"
                    customIconUri={s.customIconUri}
                    shortcutName={s.customLabel || s.name}
                    packageName={s.packageName}
                    externalUrl={s.externalUrl}
                    size={26}
                  />
                </button>
              ))}
            </div>
          </div>
        )}

      {/* Active Screen (Full Screen) */}
      <div className="relative z-0 w-full min-h-screen">{renderScreen()}</div>

      {/* Global Side Navigation Drawer */}
      <SideNavDrawer />

      {/* Global Draggable Floating Video & Background Player */}
      <FloatingVideoOverlay />

      {/* Global Draggable Floating Converted App Popup */}
      <FloatingAppPopupOverlay />

      {/* Optional User-Enabled Control & Notification Center Pull-Down */}
      <ControlCenterFloatingOverlay />

      {/* Floating Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] max-w-md w-[calc(100%-2rem)]">
          <div className="rounded-2xl bg-[#1E202B]/95 backdrop-blur-md border border-[#38BDF8]/40 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-bold text-white leading-snug">{toastMessage}</span>
            <button
              type="button"
              onClick={clearToast}
              className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
};

export default App;
