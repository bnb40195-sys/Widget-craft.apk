import abuSimbelImg from '../assets/images/wallpaper_abu_simbel_1796230739465.jpg';
import alpineSnowPeaksImg from '../assets/images/wallpaper_alpine_snow_peaks_1797177907891.jpg';
import arabianHorseDunesImg from '../assets/images/wallpaper_arabian_horse_dunes_1797275289090.jpg';
import autumnMountainRoadImg from '../assets/images/wallpaper_autumn_mountain_road_1797275288905.jpg';
import canyonSunsetRocksImg from '../assets/images/wallpaper_canyon_sunset_rocks_1797275287497.jpg';
import climateAuroraImg from '../assets/images/wallpaper_climate_aurora_storm_1797177910478.jpg';
import cobaltCarImg from '../assets/images/wallpaper_cobalt_car_1796230741821.jpg';
import desertArchImg from '../assets/images/wallpaper_desert_arch_1796230740753.jpg';
import desertSuvCarImg from '../assets/images/wallpaper_desert_suv_car_1797271901352.jpg';
import falconWildImg from '../assets/images/wallpaper_falcon_wild_sky_1797177911210.jpg';
import forestWaterfallImg from '../assets/images/wallpaper_forest_waterfall_nature_1797177908864.jpg';
import greenPlainsImg from '../assets/images/wallpaper_green_plains_meadow_1797177908548.jpg';
import kaabaDawnImg from '../assets/images/wallpaper_kaaba_dawn_1796230739732.jpg';
import milkyWayPeaksImg from '../assets/images/wallpaper_milky_way_peaks_1797275290031.jpg';
import mountainLakeImg from '../assets/images/wallpaper_mountain_lake_real_1797271900698.jpg';
import mountainMistImg from '../assets/images/wallpaper_mountain_mist_1796230741022.jpg';
import neonRainSupercarImg from '../assets/images/wallpaper_neon_rain_supercar_1797275288678.jpg';
import oceanWavesCliffImg from '../assets/images/wallpaper_ocean_waves_cliff_1797271900713.jpg';
import rainstormClimateImg from '../assets/images/wallpaper_rainstorm_lightning_climate_1797271899158.jpg';
import snowfallClimateImg from '../assets/images/wallpaper_snowfall_winter_climate_1797271900654.jpg';
import sportsCarRoadImg from '../assets/images/wallpaper_sports_car_road_1797177909918.jpg';
import surrealLampImg from '../assets/images/wallpaper_surreal_lamp_1796230741467.jpg';
import tropicalLagoonImg from '../assets/images/wallpaper_tropical_emerald_lagoon_1797275290132.jpg';
import wheatPlainsImg from '../assets/images/wallpaper_wheat_plains_sunset_1797271898918.jpg';

export type WallpaperCategoryId =
  | 'ALL'
  | 'MOUNTAINS'
  | 'PLAINS'
  | 'CARS'
  | 'CLIMATE'
  | 'NATURE'
  | 'OCEANS'
  | 'DESERT'
  | 'NIGHT_SKY'
  | 'ANIMALS'
  | 'ISLAMIC'
  | 'ANCIENT_EGYPT'
  | 'SURREAL';

export interface WallpaperCategoryMeta {
  id: WallpaperCategoryId;
  titleAr: string;
  thumbGradient: string;
  thumbImage?: string;
}

export interface WallpaperCatalogItem {
  id: string;
  titleAr: string;
  category: Exclude<WallpaperCategoryId, 'ALL'>;
  imageUrl: string;
  gradient: string;
  recommendedDim: number;
  accentColor: string;
  isFeaturedToday?: boolean;
  clockVariant?: 'CLASSIC' | 'STACKED' | 'THULUTH' | 'MINIMAL';
}

export const DEFAULT_REAL_WALLPAPER_URI = alpineSnowPeaksImg;

export const WALLPAPER_CATEGORIES: WallpaperCategoryMeta[] = [
  { id: 'ALL', titleAr: 'الكل', thumbGradient: 'linear-gradient(135deg, #272935, #14151B)', thumbImage: mountainLakeImg },
  { id: 'MOUNTAINS', titleAr: 'جبال', thumbGradient: 'linear-gradient(135deg, #334155, #090D16)', thumbImage: alpineSnowPeaksImg },
  { id: 'PLAINS', titleAr: 'سهول', thumbGradient: 'linear-gradient(135deg, #15803D, #052E16)', thumbImage: greenPlainsImg },
  { id: 'CARS', titleAr: 'سيارات', thumbGradient: 'linear-gradient(135deg, #2563EB, #090D16)', thumbImage: neonRainSupercarImg },
  { id: 'CLIMATE', titleAr: 'مناخي', thumbGradient: 'linear-gradient(135deg, #0D9488, #0F172A)', thumbImage: rainstormClimateImg },
  { id: 'NATURE', titleAr: 'طبيعية', thumbGradient: 'linear-gradient(135deg, #065F46, #0F172A)', thumbImage: autumnMountainRoadImg },
  { id: 'OCEANS', titleAr: 'بحار ومحيطات', thumbGradient: 'linear-gradient(135deg, #0E7490, #0F172A)', thumbImage: tropicalLagoonImg },
  { id: 'DESERT', titleAr: 'صحاري', thumbGradient: 'linear-gradient(135deg, #EA580C, #431407)', thumbImage: canyonSunsetRocksImg },
  { id: 'NIGHT_SKY', titleAr: 'ليل ونجوم', thumbGradient: 'linear-gradient(135deg, #312E81, #020617)', thumbImage: milkyWayPeaksImg },
  { id: 'ANIMALS', titleAr: 'حيوانات', thumbGradient: 'linear-gradient(135deg, #92400E, #09090B)', thumbImage: arabianHorseDunesImg },
  { id: 'ISLAMIC', titleAr: 'إسلامية', thumbGradient: 'linear-gradient(135deg, #1E1B4B, #78350F)', thumbImage: kaabaDawnImg },
  { id: 'ANCIENT_EGYPT', titleAr: 'مصر القديمة', thumbGradient: 'linear-gradient(135deg, #D97706, #291808)', thumbImage: abuSimbelImg },
  { id: 'SURREAL', titleAr: 'سريالي', thumbGradient: 'linear-gradient(135deg, #0D9488, #1E1B4B)', thumbImage: surrealLampImg },
];

export const WALLPAPERS_CATALOG: WallpaperCatalogItem[] = [
  // ==================== 1. MOUNTAINS (جبال) ====================
  {
    id: 'wp_alpine_peaks',
    titleAr: 'قمم الألب الذهبية',
    category: 'MOUNTAINS',
    imageUrl: alpineSnowPeaksImg,
    gradient: 'linear-gradient(160deg, #1E293B, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#FBBF24',
    isFeaturedToday: true,
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_mountain_lake',
    titleAr: 'بحيرة الجبال الفيروزية',
    category: 'MOUNTAINS',
    imageUrl: mountainLakeImg,
    gradient: 'linear-gradient(160deg, #0F766E, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#2DD4BF',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_mountain_mist',
    titleAr: 'قمم الضباب الشاهقة',
    category: 'MOUNTAINS',
    imageUrl: mountainMistImg,
    gradient: 'linear-gradient(160deg, #1E293B, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#7DD3FC',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_alpine_twilight_ridge',
    titleAr: 'حافة الشفق الجبلية',
    category: 'MOUNTAINS',
    imageUrl: '/assets/wallpapers/alpine_twilight_ridge.jpg',
    gradient: 'linear-gradient(160deg, #1E3A8A, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#93C5FD',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_alpine_alpenglow_zoom',
    titleAr: 'توهج القمم الثلجية',
    category: 'MOUNTAINS',
    imageUrl: '/assets/wallpapers/alpine_alpenglow_zoom.jpg',
    gradient: 'linear-gradient(160deg, #9A3412, #1E293B, #090D16)',
    recommendedDim: 0.24,
    accentColor: '#FDBA74',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_mountain_lake_mirror',
    titleAr: 'انعكاس البحيرات الصافية',
    category: 'MOUNTAINS',
    imageUrl: '/assets/wallpapers/mountain_lake_mirror.jpg',
    gradient: 'linear-gradient(160deg, #0D9488, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#5EEAD4',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_mountain_fjord_close',
    titleAr: 'المضيق الجبلي الهادئ',
    category: 'MOUNTAINS',
    imageUrl: '/assets/wallpapers/mountain_fjord_close.jpg',
    gradient: 'linear-gradient(160deg, #115E59, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#2DD4BF',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_mountain_mist_noir',
    titleAr: 'قمم الضباب بالأبيض والأسود',
    category: 'MOUNTAINS',
    imageUrl: '/assets/wallpapers/mountain_mist_noir.jpg',
    gradient: 'linear-gradient(160deg, #27272A, #18181B, #09090B)',
    recommendedDim: 0.24,
    accentColor: '#E4E4E7',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_mountain_mist_golden',
    titleAr: 'شروق الذرى العالية',
    category: 'MOUNTAINS',
    imageUrl: '/assets/wallpapers/mountain_mist_golden.jpg',
    gradient: 'linear-gradient(160deg, #92400E, #1E293B, #020617)',
    recommendedDim: 0.22,
    accentColor: '#FCD34D',
    clockVariant: 'CLASSIC',
  },

  // ==================== 2. PLAINS (سهول) ====================
  {
    id: 'wp_green_plains',
    titleAr: 'سهول الربيع الخضراء',
    category: 'PLAINS',
    imageUrl: greenPlainsImg,
    gradient: 'linear-gradient(160deg, #15803D, #064E3B, #052E16)',
    recommendedDim: 0.24,
    accentColor: '#86EFAC',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_wheat_plains_sunset',
    titleAr: 'سهول الغروب الواسعة',
    category: 'PLAINS',
    imageUrl: wheatPlainsImg,
    gradient: 'linear-gradient(160deg, #B45309, #365314, #090D16)',
    recommendedDim: 0.22,
    accentColor: '#FCD34D',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_green_plains_dawn',
    titleAr: 'فجر المروج الخضراء',
    category: 'PLAINS',
    imageUrl: '/assets/wallpapers/green_plains_dawn.jpg',
    gradient: 'linear-gradient(160deg, #166534, #064E3B, #052E16)',
    recommendedDim: 0.24,
    accentColor: '#4ADE80',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_green_plains_emerald',
    titleAr: 'عمق الوادي الزمردي',
    category: 'PLAINS',
    imageUrl: '/assets/wallpapers/green_plains_emerald.jpg',
    gradient: 'linear-gradient(160deg, #065F46, #022C22, #040B09)',
    recommendedDim: 0.22,
    accentColor: '#34D399',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_wheat_plains_amber',
    titleAr: 'حقول القمح الذهبية',
    category: 'PLAINS',
    imageUrl: '/assets/wallpapers/wheat_plains_amber.jpg',
    gradient: 'linear-gradient(160deg, #D97706, #451A03, #1C1917)',
    recommendedDim: 0.22,
    accentColor: '#FDE68A',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_wheat_plains_horizon',
    titleAr: 'أفق السهول الدافئ',
    category: 'PLAINS',
    imageUrl: '/assets/wallpapers/wheat_plains_horizon.jpg',
    gradient: 'linear-gradient(160deg, #7C2D12, #291808, #090D16)',
    recommendedDim: 0.22,
    accentColor: '#FB923C',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_autumn_valley_plains',
    titleAr: 'وادي الخريف الممتد',
    category: 'PLAINS',
    imageUrl: '/assets/wallpapers/autumn_valley_plains.jpg',
    gradient: 'linear-gradient(160deg, #9A3412, #365314, #090D16)',
    recommendedDim: 0.22,
    accentColor: '#F59E0B',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_plains_nordic_breeze',
    titleAr: 'نسيم السهول الشمالية',
    category: 'PLAINS',
    imageUrl: '/assets/wallpapers/plains_nordic_breeze.jpg',
    gradient: 'linear-gradient(160deg, #0E7490, #064E3B, #020617)',
    recommendedDim: 0.24,
    accentColor: '#67E8F9',
    clockVariant: 'MINIMAL',
  },

  // ==================== 3. CARS (سيارات) ====================
  {
    id: 'wp_neon_rain_supercar',
    titleAr: 'سوبركار في شارع المطر الليلي',
    category: 'CARS',
    imageUrl: neonRainSupercarImg,
    gradient: 'linear-gradient(160deg, #0E7490, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#38BDF8',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_sports_car_road',
    titleAr: 'طريق الساحل والسيارة الرياضية',
    category: 'CARS',
    imageUrl: sportsCarRoadImg,
    gradient: 'linear-gradient(160deg, #1E293B, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#94A3B8',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_desert_suv_car',
    titleAr: 'سيارة الكوبيه في طريق الوادي',
    category: 'CARS',
    imageUrl: desertSuvCarImg,
    gradient: 'linear-gradient(160deg, #9A3412, #1E293B, #020617)',
    recommendedDim: 0.22,
    accentColor: '#FDBA74',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_cobalt_car',
    titleAr: 'سيارة كوبالت الليلية',
    category: 'CARS',
    imageUrl: cobaltCarImg,
    gradient: 'linear-gradient(160deg, #1E3A8A, #0F172A, #030712)',
    recommendedDim: 0.24,
    accentColor: '#38BDF8',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_sports_car_sunset_curve',
    titleAr: 'منعطف الغروب الرياضي',
    category: 'CARS',
    imageUrl: '/assets/wallpapers/sports_car_sunset_curve.jpg',
    gradient: 'linear-gradient(160deg, #C2410C, #1E293B, #020617)',
    recommendedDim: 0.22,
    accentColor: '#FB923C',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_sports_car_silver_track',
    titleAr: 'السيارة الفضية على الحلبة',
    category: 'CARS',
    imageUrl: '/assets/wallpapers/sports_car_silver_track.jpg',
    gradient: 'linear-gradient(160deg, #334155, #18181B, #09090B)',
    recommendedDim: 0.22,
    accentColor: '#CBD5E1',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_cobalt_car_closeup',
    titleAr: 'تفاصيل المحرك الأزرق الليلي',
    category: 'CARS',
    imageUrl: '/assets/wallpapers/cobalt_car_closeup.jpg',
    gradient: 'linear-gradient(160deg, #1D4ED8, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#60A5FA',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_cobalt_car_crimson_glow',
    titleAr: 'سيارة النيون القرمزية',
    category: 'CARS',
    imageUrl: '/assets/wallpapers/cobalt_car_crimson_glow.jpg',
    gradient: 'linear-gradient(160deg, #881337, #1E1B4B, #09090B)',
    recommendedDim: 0.22,
    accentColor: '#FB7185',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_neon_supercar_mirror',
    titleAr: 'انعكاس الأضواء والمطر',
    category: 'CARS',
    imageUrl: '/assets/wallpapers/neon_supercar_mirror.jpg',
    gradient: 'linear-gradient(160deg, #0284C7, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#38BDF8',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_desert_coupe_dusk',
    titleAr: 'طريق الصحراء عند الغسق',
    category: 'CARS',
    imageUrl: '/assets/wallpapers/desert_coupe_dusk.jpg',
    gradient: 'linear-gradient(160deg, #312E81, #7C2D12, #090D16)',
    recommendedDim: 0.22,
    accentColor: '#C4B5FD',
    clockVariant: 'CLASSIC',
  },

  // ==================== 4. CLIMATE (مناخي) ====================
  {
    id: 'wp_rainstorm_climate',
    titleAr: 'عاصفة رعدية وأمطار غزيرة',
    category: 'CLIMATE',
    imageUrl: rainstormClimateImg,
    gradient: 'linear-gradient(160deg, #1E293B, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#93C5FD',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_snowfall_climate',
    titleAr: 'تساقط الثلوج في الغابة',
    category: 'CLIMATE',
    imageUrl: snowfallClimateImg,
    gradient: 'linear-gradient(160deg, #475569, #1E293B, #0F172A)',
    recommendedDim: 0.26,
    accentColor: '#E2E8F0',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_climate_aurora',
    titleAr: 'الشفق القطبي والعاصفة',
    category: 'CLIMATE',
    imageUrl: climateAuroraImg,
    gradient: 'linear-gradient(160deg, #064E3B, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#34D399',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_storm_lightning_close',
    titleAr: 'وميض البرق في الأفق',
    category: 'CLIMATE',
    imageUrl: '/assets/wallpapers/storm_lightning_close.jpg',
    gradient: 'linear-gradient(160deg, #1E1B4B, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#A5B4FC',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_storm_monsoon_dark',
    titleAr: 'سحب المطر الموسمية',
    category: 'CLIMATE',
    imageUrl: '/assets/wallpapers/storm_monsoon_dark.jpg',
    gradient: 'linear-gradient(160deg, #1E293B, #090D16, #020617)',
    recommendedDim: 0.2,
    accentColor: '#7DD3FC',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_snowfall_arctic_blue',
    titleAr: 'برد القطب الأزرق',
    category: 'CLIMATE',
    imageUrl: '/assets/wallpapers/snowfall_arctic_blue.jpg',
    gradient: 'linear-gradient(160deg, #0284C7, #1E293B, #0F172A)',
    recommendedDim: 0.24,
    accentColor: '#BAE6FD',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_snowfall_pine_close',
    titleAr: 'أشجار الصنوبر المثلجة',
    category: 'CLIMATE',
    imageUrl: '/assets/wallpapers/snowfall_pine_close.jpg',
    gradient: 'linear-gradient(160deg, #334155, #1E293B, #090D16)',
    recommendedDim: 0.24,
    accentColor: '#F1F5F9',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_aurora_borealis_emerald',
    titleAr: 'ستار الشفق الأخضر',
    category: 'CLIMATE',
    imageUrl: '/assets/wallpapers/aurora_borealis_emerald.jpg',
    gradient: 'linear-gradient(160deg, #047857, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#6EE7B7',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_aurora_polar_violet',
    titleAr: 'الشفق القطبي البنفسجي',
    category: 'CLIMATE',
    imageUrl: '/assets/wallpapers/aurora_polar_violet.jpg',
    gradient: 'linear-gradient(160deg, #4C1D95, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#C4B5FD',
    clockVariant: 'MINIMAL',
  },

  // ==================== 5. NATURE (طبيعية) ====================
  {
    id: 'wp_autumn_mountain_road',
    titleAr: 'طريق الغابة الخريفية والضباب',
    category: 'NATURE',
    imageUrl: autumnMountainRoadImg,
    gradient: 'linear-gradient(160deg, #B45309, #14532D, #090D16)',
    recommendedDim: 0.22,
    accentColor: '#FBBF24',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_forest_waterfall',
    titleAr: 'شلال الغابة المطيرة',
    category: 'NATURE',
    imageUrl: forestWaterfallImg,
    gradient: 'linear-gradient(160deg, #064E3B, #022C22, #040B09)',
    recommendedDim: 0.25,
    accentColor: '#6EE7B7',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_forest_waterfall_mist',
    titleAr: 'ضباب الشلال العميق',
    category: 'NATURE',
    imageUrl: '/assets/wallpapers/forest_waterfall_mist.jpg',
    gradient: 'linear-gradient(160deg, #065F46, #022C22, #040B09)',
    recommendedDim: 0.24,
    accentColor: '#34D399',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_forest_moss_emerald',
    titleAr: 'غابة الطحلب والأحجار',
    category: 'NATURE',
    imageUrl: '/assets/wallpapers/forest_moss_emerald.jpg',
    gradient: 'linear-gradient(160deg, #14532D, #052E16, #020617)',
    recommendedDim: 0.24,
    accentColor: '#4ADE80',
    clockVariant: 'CLASSIC',
  },

  // ==================== 6. OCEANS (بحار ومحيطات) ====================
  {
    id: 'wp_tropical_lagoon',
    titleAr: 'البحيرة الاستوائية الزمردية',
    category: 'OCEANS',
    imageUrl: tropicalLagoonImg,
    gradient: 'linear-gradient(160deg, #0D9488, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#2DD4BF',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_ocean_waves_cliff',
    titleAr: 'أمواج المحيط والصخور الساحلية',
    category: 'OCEANS',
    imageUrl: oceanWavesCliffImg,
    gradient: 'linear-gradient(160deg, #0E7490, #0F172A, #020617)',
    recommendedDim: 0.24,
    accentColor: '#67E8F9',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_tropical_lagoon_sunset',
    titleAr: 'شاطئ الغروب الاستوائي',
    category: 'OCEANS',
    imageUrl: '/assets/wallpapers/tropical_lagoon_sunset.jpg',
    gradient: 'linear-gradient(160deg, #D97706, #0F766E, #090D16)',
    recommendedDim: 0.22,
    accentColor: '#FCD34D',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_tropical_waterfall_zoom',
    titleAr: 'شلال الخليج الفيروزي',
    category: 'OCEANS',
    imageUrl: '/assets/wallpapers/tropical_waterfall_zoom.jpg',
    gradient: 'linear-gradient(160deg, #0D9488, #064E3B, #020617)',
    recommendedDim: 0.24,
    accentColor: '#5EEAD4',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_ocean_cliff_teal',
    titleAr: 'منحدرات البحر الأزرق',
    category: 'OCEANS',
    imageUrl: '/assets/wallpapers/ocean_cliff_teal.jpg',
    gradient: 'linear-gradient(160deg, #0369A1, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#38BDF8',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_ocean_storm_foam',
    titleAr: 'زبد الأمواج الهائجة',
    category: 'OCEANS',
    imageUrl: '/assets/wallpapers/ocean_storm_foam.jpg',
    gradient: 'linear-gradient(160deg, #1E293B, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#94A3B8',
    clockVariant: 'STACKED',
  },

  // ==================== 7. DESERT & CANYONS (صحاري) ====================
  {
    id: 'wp_canyon_sunset_rocks',
    titleAr: 'صخور الوادي عند الغروب',
    category: 'DESERT',
    imageUrl: canyonSunsetRocksImg,
    gradient: 'linear-gradient(160deg, #C2410C, #431407, #1C1917)',
    recommendedDim: 0.22,
    accentColor: '#FDBA74',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_desert_arch',
    titleAr: 'قوس الصحراء الذهبي',
    category: 'DESERT',
    imageUrl: desertArchImg,
    gradient: 'linear-gradient(160deg, #9A3412, #431407, #1C1917)',
    recommendedDim: 0.24,
    accentColor: '#FB923C',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_desert_arch_crimson',
    titleAr: 'قوس الرمال القرمزي',
    category: 'DESERT',
    imageUrl: '/assets/wallpapers/desert_arch_crimson.jpg',
    gradient: 'linear-gradient(160deg, #991B1B, #450A0A, #1C1917)',
    recommendedDim: 0.22,
    accentColor: '#FCA5A5',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_desert_arch_nightfall',
    titleAr: 'قوس الصحراء تحت النجوم',
    category: 'DESERT',
    imageUrl: '/assets/wallpapers/desert_arch_nightfall.jpg',
    gradient: 'linear-gradient(160deg, #312E81, #1E1B4B, #090D16)',
    recommendedDim: 0.2,
    accentColor: '#A5B4FC',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_canyon_golden_wall',
    titleAr: 'جدار الأخدود الذهبي',
    category: 'DESERT',
    imageUrl: '/assets/wallpapers/canyon_golden_wall.jpg',
    gradient: 'linear-gradient(160deg, #B45309, #451A03, #1C1917)',
    recommendedDim: 0.22,
    accentColor: '#FCD34D',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_canyon_dramatic_sky',
    titleAr: 'سماء الأخدود الدرامية',
    category: 'DESERT',
    imageUrl: '/assets/wallpapers/canyon_dramatic_sky.jpg',
    gradient: 'linear-gradient(160deg, #7C2D12, #292524, #0C0A09)',
    recommendedDim: 0.24,
    accentColor: '#FDBA74',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_sahara_dunes_sunrise',
    titleAr: 'شروق كثبان الصحراء الكبرى',
    category: 'DESERT',
    imageUrl: '/assets/wallpapers/sahara_dunes_sunrise.jpg',
    gradient: 'linear-gradient(160deg, #D97706, #78350F, #1C1917)',
    recommendedDim: 0.24,
    accentColor: '#FDE68A',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_red_rock_valley',
    titleAr: 'وادي الصخور الحمراء',
    category: 'DESERT',
    imageUrl: '/assets/wallpapers/red_rock_valley.jpg',
    gradient: 'linear-gradient(160deg, #9A3412, #431407, #090D16)',
    recommendedDim: 0.22,
    accentColor: '#FB923C',
    clockVariant: 'MINIMAL',
  },

  // ==================== 8. NIGHT SKY (ليل ونجوم) ====================
  {
    id: 'wp_milky_way_peaks',
    titleAr: 'درب التبانة فوق القمم',
    category: 'NIGHT_SKY',
    imageUrl: milkyWayPeaksImg,
    gradient: 'linear-gradient(160deg, #1E1B4B, #0F172A, #020617)',
    recommendedDim: 0.18,
    accentColor: '#C4B5FD',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_milky_way_core_zoom',
    titleAr: 'قلب المجرة الساطع',
    category: 'NIGHT_SKY',
    imageUrl: '/assets/wallpapers/milky_way_core_zoom.jpg',
    gradient: 'linear-gradient(160deg, #312E81, #1E1B4B, #020617)',
    recommendedDim: 0.18,
    accentColor: '#DDD6FE',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_starlit_lake_reflection',
    titleAr: 'مرآة النجوم فوق البحيرة',
    category: 'NIGHT_SKY',
    imageUrl: '/assets/wallpapers/starlit_lake_reflection.jpg',
    gradient: 'linear-gradient(160deg, #0F172A, #1E1B4B, #020617)',
    recommendedDim: 0.18,
    accentColor: '#93C5FD',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_night_sky_galaxy_mist',
    titleAr: 'سديم الليل القطبي',
    category: 'NIGHT_SKY',
    imageUrl: '/assets/wallpapers/night_sky_galaxy_mist.jpg',
    gradient: 'linear-gradient(160deg, #3B0764, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#E879F9',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_misty_twilight_forest',
    titleAr: 'غابة الغسق الضبابية',
    category: 'NIGHT_SKY',
    imageUrl: '/assets/wallpapers/misty_twilight_forest.jpg',
    gradient: 'linear-gradient(160deg, #1E293B, #0F172A, #020617)',
    recommendedDim: 0.2,
    accentColor: '#94A3B8',
    clockVariant: 'MINIMAL',
  },

  // ==================== 9. ANIMALS (حيوانات) ====================
  {
    id: 'wp_arabian_horse_dunes',
    titleAr: 'الجواد العربي على الكثبان',
    category: 'ANIMALS',
    imageUrl: arabianHorseDunesImg,
    gradient: 'linear-gradient(160deg, #B45309, #451A03, #09090B)',
    recommendedDim: 0.2,
    accentColor: '#FBBF24',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_falcon_wild',
    titleAr: 'الصقر الحر عند الغروب',
    category: 'ANIMALS',
    imageUrl: falconWildImg,
    gradient: 'linear-gradient(160deg, #78350F, #1C1917, #09090B)',
    recommendedDim: 0.22,
    accentColor: '#F59E0B',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_falcon_golden_close',
    titleAr: 'نظرة الصقر الذهبي',
    category: 'ANIMALS',
    imageUrl: '/assets/wallpapers/falcon_golden_close.jpg',
    gradient: 'linear-gradient(160deg, #92400E, #1C1917, #09090B)',
    recommendedDim: 0.2,
    accentColor: '#FBBF24',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_arabian_stallion_profile',
    titleAr: 'أصالة الخيل العربية',
    category: 'ANIMALS',
    imageUrl: '/assets/wallpapers/arabian_stallion_profile.jpg',
    gradient: 'linear-gradient(160deg, #78350F, #291808, #09090B)',
    recommendedDim: 0.22,
    accentColor: '#FDE68A',
    clockVariant: 'CLASSIC',
  },

  // ==================== 10. ISLAMIC (إسلامية) ====================
  {
    id: 'wp_kaaba_dawn',
    titleAr: 'فجر الحرم المكي',
    category: 'ISLAMIC',
    imageUrl: kaabaDawnImg,
    gradient: 'linear-gradient(160deg, #1E1B4B, #78350F, #090D16)',
    recommendedDim: 0.26,
    accentColor: '#FBBF24',
    clockVariant: 'THULUTH',
  },
  {
    id: 'wp_kaaba_golden_close',
    titleAr: 'بهاء الكعبة المشرفة',
    category: 'ISLAMIC',
    imageUrl: '/assets/wallpapers/kaaba_golden_close.jpg',
    gradient: 'linear-gradient(160deg, #78350F, #1E1B4B, #090D16)',
    recommendedDim: 0.24,
    accentColor: '#FCD34D',
    clockVariant: 'THULUTH',
  },
  {
    id: 'wp_kaaba_night_crescent',
    titleAr: 'سكون الحرم ليلاً',
    category: 'ISLAMIC',
    imageUrl: '/assets/wallpapers/kaaba_night_crescent.jpg',
    gradient: 'linear-gradient(160deg, #1E1B4B, #0F172A, #020617)',
    recommendedDim: 0.22,
    accentColor: '#EAB308',
    clockVariant: 'THULUTH',
  },

  // ==================== 11. ANCIENT EGYPT (مصر القديمة) ====================
  {
    id: 'wp_abu_simbel',
    titleAr: 'معبد أبو سمبل',
    category: 'ANCIENT_EGYPT',
    imageUrl: abuSimbelImg,
    gradient: 'linear-gradient(160deg, #78350F, #451A03, #0C0A09)',
    recommendedDim: 0.24,
    accentColor: '#FCD34D',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_abu_simbel_golden',
    titleAr: 'رمسيس في نور الشمس',
    category: 'ANCIENT_EGYPT',
    imageUrl: '/assets/wallpapers/abu_simbel_golden.jpg',
    gradient: 'linear-gradient(160deg, #B45309, #451A03, #0C0A09)',
    recommendedDim: 0.24,
    accentColor: '#FBBF24',
    clockVariant: 'STACKED',
  },
  {
    id: 'wp_abu_simbel_sunset',
    titleAr: 'غروب الحضارة الفرعونية',
    category: 'ANCIENT_EGYPT',
    imageUrl: '/assets/wallpapers/abu_simbel_sunset.jpg',
    gradient: 'linear-gradient(160deg, #9A3412, #431407, #0C0A09)',
    recommendedDim: 0.24,
    accentColor: '#FB923C',
    clockVariant: 'CLASSIC',
  },

  // ==================== 12. SURREAL (سريالي) ====================
  {
    id: 'wp_surreal_lamp',
    titleAr: 'مصباح السكون',
    category: 'SURREAL',
    imageUrl: surrealLampImg,
    gradient: 'linear-gradient(160deg, #115E59, #1E1B4B, #090D16)',
    recommendedDim: 0.24,
    accentColor: '#5EEAD4',
    clockVariant: 'CLASSIC',
  },
  {
    id: 'wp_surreal_lamp_azure',
    titleAr: 'إضاءة الحلم الأزرق',
    category: 'SURREAL',
    imageUrl: '/assets/wallpapers/surreal_lamp_azure.jpg',
    gradient: 'linear-gradient(160deg, #0369A1, #1E1B4B, #090D16)',
    recommendedDim: 0.24,
    accentColor: '#38BDF8',
    clockVariant: 'MINIMAL',
  },
  {
    id: 'wp_surreal_lamp_amber',
    titleAr: 'سراج العنبر الدافئ',
    category: 'SURREAL',
    imageUrl: '/assets/wallpapers/surreal_lamp_amber.jpg',
    gradient: 'linear-gradient(160deg, #92400E, #312E81, #090D16)',
    recommendedDim: 0.24,
    accentColor: '#FCD34D',
    clockVariant: 'CLASSIC',
  },
];

export function resolveWallpaperUri(item: WallpaperCatalogItem): string {
  return item.imageUrl;
}
