import { formatNumerals } from './numeralFormatter';

export interface LiveFootballMatch {
  id: string;
  leagueId: string;
  leagueNameAr: string;
  leagueLogo?: string | null;
  competitionTypeAr?: string;
  roundAr?: string;
  homeName: string;
  homeNameEn?: string | null;
  homeShort: string;
  homeLogo: string | null;
  homeScore: string;
  awayName: string;
  awayNameEn?: string | null;
  awayShort: string;
  awayLogo: string | null;
  awayScore: string;
  statusState: 'in' | 'pre' | 'post';
  statusTextAr: string;
  clock: string;
  kickoffIso: string;
  venue: string;
  broadcasts: string[];
  scorersHome: string[];
  scorersAway: string[];
}

export function formatAppClock(date: Date, use24h: boolean, useArabicNumerals: boolean): string {
  const h24 = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const timeStr = use24h
    ? `${String(h24).padStart(2, '0')}:${mins}`
    : `${h24 % 12 || 12}:${mins} ${h24 >= 12 ? 'م' : 'ص'}`;
  return formatNumerals(timeStr, useArabicNumerals);
}

export function formatDateKeyYYYYMMDD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export function formatAppKickoff(iso: string, use24h: boolean, useArabicNumerals: boolean): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const clock = formatAppClock(d, use24h, useArabicNumerals);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const matchStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((matchStart - todayStart) / 86_400_000);
    const dateLabel =
      diffDays === 0
        ? 'اليوم'
        : diffDays === -1
          ? 'أمس'
          : diffDays === 1
            ? 'غداً'
            : formatNumerals(`${d.getDate()}/${d.getMonth() + 1}`, useArabicNumerals);
    return `${clock} · ${dateLabel}`;
  } catch {
    return '';
  }
}

export interface FootballMatchesResponse {
  ok: boolean;
  updatedAt: number;
  date?: string;
  lite?: boolean;
  stale?: boolean;
  fromLocalCache?: boolean;
  matches: LiveFootballMatch[];
  leagues: { id: string; nameAr: string; count: number; logo?: string | null }[];
}

export interface MatchLineupPlayer {
  nameAr: string;
  rawNameEn?: string | null;
  jersey: string;
  positionAr: string;
  group: 'GK' | 'DEF' | 'MID' | 'FWD';
  starter: boolean;
  subbedIn: boolean;
  subbedOut: boolean;
  place: number;
  headshot?: string | null;
  yellowCard?: boolean;
  redCard?: boolean;
  secondYellow?: boolean;
  goalScored?: boolean;
  ownGoal?: boolean;
  assist?: boolean;
  injury?: boolean;
  suspended?: boolean;
  rating?: number | null;
  age?: number | null;
  countryCode?: string | null;
  countryName?: string | null;
  flagUrl?: string | null;
}

export interface MatchTeamLineup {
  teamNameAr: string;
  teamNameEn?: string | null;
  formation: string;
  coachAr?: string | null;
  starters: MatchLineupPlayer[];
  substitutes: MatchLineupPlayer[];
}

export interface MatchStatItem {
  key: string;
  labelAr: string;
  homeVal: string;
  awayVal: string;
}

export interface MatchTimelineEvent {
  id: string;
  minute: string;
  period: number;
  kind: 'goal' | 'yellow' | 'red' | 'sub' | 'info';
  labelAr: string;
  descriptionAr: string;
  teamNameAr: string;
  side: 'home' | 'away' | 'neutral';
}

export interface MatchCommentaryItem {
  id: string;
  sequence: number;
  minute: string;
  textAr: string;
  textEn: string;
  kind: 'goal' | 'shot' | 'corner' | 'card' | 'sub' | 'foul' | 'kickoff' | 'info';
  isScoring: boolean;
  side: 'home' | 'away' | 'neutral';
}

export interface MatchHighlightVideo {
  id: string;
  titleAr: string;
  clipKind?: 'goal' | 'summary' | 'highlight';
  durationSec: number;
  thumbnail: string | null;
  videoUrl: string | null;
}

export interface FootballMatchDetails {
  ok: boolean;
  leagueNameAr: string;
  leagueLogo?: string | null;
  competitionTypeAr?: string;
  roundAr?: string;
  statusState?: 'in' | 'pre' | 'post';
  clock?: string;
  venueAr: string;
  refereeAr: string;
  attendance: number;
  broadcasts: string[];
  homeLineup: MatchTeamLineup;
  awayLineup: MatchTeamLineup;
  stats: MatchStatItem[];
  events: MatchTimelineEvent[];
  commentary: MatchCommentaryItem[];
  videos: MatchHighlightVideo[];
}

export interface ChampionshipItem {
  slug: string;
  nameAr: string;
  subtitleAr: string;
  category: 'clubs' | 'nations' | 'youth';
  isTop: boolean;
  logoUrl: string;
}

export interface StandingRow {
  rank: number;
  teamId: string;
  teamNameAr: string;
  teamLogo: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  zone: 'ucl' | 'uel' | 'conf' | 'rel' | 'adv' | 'none';
  zoneLabelAr: string;
}

export interface StandingGroup {
  groupNameAr: string;
  rows: StandingRow[];
}

export interface LeaderPlayer {
  rank: number;
  playerId: string;
  playerNameAr: string;
  rawNameEn?: string | null;
  teamNameAr: string;
  teamLogo: string | null;
  headshot: string | null;
  matchesPlayed: number;
  value: number;
}

export interface LeagueStandingsResponse {
  ok: boolean;
  league: ChampionshipItem;
  hasGroups: boolean;
  groups: StandingGroup[];
  scorers: LeaderPlayer[];
  assists: LeaderPlayer[];
  matches: LiveFootballMatch[];
}

export interface ExtraLeaguePreset {
  slug: string;
  nameAr: string;
  regionAr: string;
}

export const EXTRA_LEAGUE_PRESETS: ExtraLeaguePreset[] = [
  { slug: 'eng.fa', nameAr: 'كأس الاتحاد الإنجليزي', regionAr: 'إنجلترا' },
  { slug: 'esp.copa_del_rey', nameAr: 'كأس ملك إسبانيا', regionAr: 'إسبانيا' },
  { slug: 'ita.coppa_italia', nameAr: 'كأس إيطاليا', regionAr: 'إيطاليا' },
  { slug: 'ger.dfb_pokal', nameAr: 'كأس ألمانيا', regionAr: 'ألمانيا' },
  { slug: 'fra.coupe_de_france', nameAr: 'كأس فرنسا', regionAr: 'فرنسا' },
  { slug: 'caf.nations', nameAr: 'كأس أمم أفريقيا', regionAr: 'أفريقيا' },
  { slug: 'usa.1', nameAr: 'الدوري الأمريكي', regionAr: 'أمريكا الشمالية' },
  { slug: 'conmebol.libertadores', nameAr: 'كوبا ليبرتادوريس', regionAr: 'أمريكا الجنوبية' },
  { slug: 'arg.1', nameAr: 'الدوري الأرجنتيني', regionAr: 'الأرجنتين' },
  { slug: 'mex.1', nameAr: 'الدوري المكسيكي', regionAr: 'المكسيك' },
  { slug: 'bel.1', nameAr: 'الدوري البلجيكي', regionAr: 'بلجيكا' },
  { slug: 'fifa.world', nameAr: 'كأس العالم', regionAr: 'عالمي' },
];

const EXTRA_LEAGUES_KEY = 'themat_extra_leagues_v1';
const CUSTOM_LEAGUES_META_KEY = 'themat_custom_leagues_meta_v1';
const FAVORITE_LEAGUES_KEY = 'themat_favorite_championships_v1';

export function getSavedExtraLeagues(): string[] {
  try {
    const raw = localStorage.getItem(EXTRA_LEAGUES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === 'string' && /^[a-z0-9._-]+$/i.test(s))
      : [];
  } catch {
    return [];
  }
}

export function saveExtraLeagues(slugs: string[]) {
  try {
    const clean = Array.from(new Set(slugs.map((s) => s.trim()).filter((s) => /^[a-z0-9._-]+$/i.test(s)))).slice(0, 8);
    localStorage.setItem(EXTRA_LEAGUES_KEY, JSON.stringify(clean));
    memMatchesCache.clear();
  } catch {
    // ignore storage quota errors
  }
}

export function getCustomLeagueLabels(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CUSTOM_LEAGUES_META_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveCustomLeagueLabel(slug: string, nameAr: string) {
  try {
    const map = getCustomLeagueLabels();
    map[slug] = nameAr.trim();
    localStorage.setItem(CUSTOM_LEAGUES_META_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getFavoriteLeagues(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_LEAGUES_KEY);
    if (!raw) return ['uefa.champions', 'eng.1', 'ksa.1'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return ['uefa.champions', 'eng.1', 'ksa.1'];
  }
}

export function saveFavoriteLeagues(slugs: string[]) {
  try {
    localStorage.setItem(FAVORITE_LEAGUES_KEY, JSON.stringify(Array.from(new Set(slugs))));
  } catch {
    // ignore storage quota errors
  }
}

export interface FavoriteTeamItem {
  nameAr: string;
  logo: string | null;
}

export const SUGGESTED_FAVORITE_TEAMS: FavoriteTeamItem[] = [
  // Spain
  { nameAr: 'ريال مدريد', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png' },
  { nameAr: 'برشلونة', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png' },
  { nameAr: 'أتلتيكو مدريد', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png' },
  { nameAr: 'إشبيلية', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/243.png' },
  { nameAr: 'فالنسيا', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/94.png' },
  { nameAr: 'ريال بيتيس', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/244.png' },
  { nameAr: 'أتلتيك بلباو', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/93.png' },
  { nameAr: 'فياريال', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/102.png' },
  // England
  { nameAr: 'ليفربول', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png' },
  { nameAr: 'أرسنال', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' },
  { nameAr: 'مانشستر سيتي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png' },
  { nameAr: 'مانشستر يونايتد', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png' },
  { nameAr: 'تشيلسي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png' },
  { nameAr: 'توتنهام', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png' },
  { nameAr: 'نيوكاسل يونايتد', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/361.png' },
  { nameAr: 'أستون فيلا', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/362.png' },
  // Germany & France
  { nameAr: 'بايرن ميونخ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png' },
  { nameAr: 'بوروسيا دورتموند', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png' },
  { nameAr: 'باير ليفركوزن', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png' },
  { nameAr: 'لايبزيغ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png' },
  { nameAr: 'باريس سان جيرمان', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png' },
  { nameAr: 'مارسيليا', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png' },
  { nameAr: 'ليون', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/167.png' },
  { nameAr: 'موناكو', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/174.png' },
  // Italy
  { nameAr: 'إنتر ميلان', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png' },
  { nameAr: 'ميلان', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png' },
  { nameAr: 'يوفنتوس', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png' },
  { nameAr: 'نابولي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/114.png' },
  { nameAr: 'روما', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png' },
  { nameAr: 'لاتسيو', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png' },
  { nameAr: 'أتالانتا', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/105.png' },
  // Portugal / Netherlands / Turkey
  { nameAr: 'بنفيكا', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1929.png' },
  { nameAr: 'بورتو', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/437.png' },
  { nameAr: 'أياكس', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/139.png' },
  { nameAr: 'غلطة سراي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/432.png' },
  { nameAr: 'فنربخشة', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/436.png' },
  // Arab Clubs (verified ESPN & TheSportsDB official badges)
  { nameAr: 'الهلال', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/929.png' },
  { nameAr: 'النصر', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/817.png' },
  { nameAr: 'الاتحاد', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2276.png' },
  { nameAr: 'الأهلي السعودي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8346.png' },
  { nameAr: 'الشباب', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/793.png' },
  { nameAr: 'الاتفاق', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8363.png' },
  { nameAr: 'مولودية الجزائر', logo: 'https://r2.thesportsdb.com/images/media/team/badge/xxr6gc1776382874.png' },
  { nameAr: 'الوداد الرياضي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8625.png' },
  { nameAr: 'الرجاء الرياضي', logo: 'https://r2.thesportsdb.com/images/media/team/badge/1cg64m1551428003.png' },
  { nameAr: 'الأهلي المصري', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/10207.png' },
  { nameAr: 'الترجي التونسي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8377.png' },
  { nameAr: 'إنتر ميامي', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20232.png' },
];

const FAVORITE_TEAMS_KEY = 'themat_favorite_teams_v1';

export function getFavoriteTeams(): FavoriteTeamItem[] {
  try {
    const raw = localStorage.getItem(FAVORITE_TEAMS_KEY);
    if (!raw) {
      return [
        { nameAr: 'ريال مدريد', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png' },
        { nameAr: 'ليفربول', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png' },
      ];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is FavoriteTeamItem =>
        Boolean(t && typeof t.nameAr === 'string' && t.nameAr.trim())
    );
  } catch {
    return [];
  }
}

export function saveFavoriteTeams(teams: FavoriteTeamItem[]) {
  try {
    const dedup = new Map<string, FavoriteTeamItem>();
    for (const t of teams) {
      const k = t.nameAr.trim();
      if (k && !dedup.has(k)) dedup.set(k, { nameAr: k, logo: t.logo || null });
    }
    localStorage.setItem(FAVORITE_TEAMS_KEY, JSON.stringify(Array.from(dedup.values())));
  } catch {
    // ignore storage quota errors
  }
}

const DATA_SAVER_PREF_KEY = 'themat_football_data_saver_v1';
const MATCHES_CACHE_PREFIX = 'themat_matches_day_v4_';
const STANDINGS_CACHE_PREFIX = 'themat_standings_v3_';
const DETAILS_CACHE_PREFIX = 'themat_match_details_v3_';
const CHAMPIONSHIPS_CACHE_KEY = 'themat_championships_catalog_v1';

export type DataSaverPref = 'auto' | 'on' | 'off';

interface NavigatorConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function isWeakCellularDetected(): boolean {
  try {
    const nav = navigator as Navigator & {
      connection?: NavigatorConnectionLike;
      mozConnection?: NavigatorConnectionLike;
      webkitConnection?: NavigatorConnectionLike;
    };
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    if (!conn) return false;
    if (conn.saveData) return true;
    return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g' || conn.effectiveType === '3g';
  } catch {
    return false;
  }
}

export function getDataSaverPreference(): DataSaverPref {
  try {
    const val = localStorage.getItem(DATA_SAVER_PREF_KEY);
    if (val === 'on' || val === 'off' || val === 'auto') return val;
  } catch {
    // ignore storage access issues
  }
  return 'auto';
}

export function setDataSaverPreference(pref: DataSaverPref): void {
  try {
    localStorage.setItem(DATA_SAVER_PREF_KEY, pref);
  } catch {
    // ignore
  }
}

export function isDataSaverActive(pref?: DataSaverPref): boolean {
  const mode = pref ?? getDataSaverPreference();
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return isWeakCellularDetected();
}

function sanitizeNoWorldCategory(data: FootballMatchesResponse): FootballMatchesResponse {
  const cleanMatches = (data.matches || []).filter(
    (m) => m.leagueId !== 'all' && m.leagueNameAr !== 'بطولات عالمية'
  );
  const cleanLeagues = (data.leagues || []).filter(
    (lg) => lg.id !== 'all' && lg.nameAr !== 'بطولات عالمية'
  );
  return {
    ...data,
    matches: cleanMatches,
    leagues: cleanLeagues,
  };
}

export function getCachedMatchesLocal(dateKey: string): FootballMatchesResponse | null {
  try {
    const raw = localStorage.getItem(`${MATCHES_CACHE_PREFIX}${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FootballMatchesResponse;
    if (!parsed || !Array.isArray(parsed.matches)) return null;
    return { ...sanitizeNoWorldCategory(parsed), fromLocalCache: true };
  } catch {
    return null;
  }
}

function saveCachedMatchesLocal(dateKey: string, data: FootballMatchesResponse): void {
  try {
    localStorage.setItem(`${MATCHES_CACHE_PREFIX}${dateKey}`, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

async function fetchJsonWithRetry<T>(url: string, timeoutMs = 11000, retries = 1): Promise<T> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      window.clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP_${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      window.clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => window.setTimeout(r, 450));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('NETWORK_ERROR');
}

const memMatchesCache = new Map<string, { at: number; data: FootballMatchesResponse }>();

export async function fetchAllFootballMatches(
  force = false,
  dateKey?: string,
  liteOverride?: boolean
): Promise<FootballMatchesResponse> {
  const effectiveDate = dateKey && /^\d{8}$/.test(dateKey) ? dateKey : formatDateKeyYYYYMMDD(new Date());
  const useLite = typeof liteOverride === 'boolean' ? liteOverride : isDataSaverActive();
  const memKey = `${effectiveDate}_${useLite ? 'lite' : 'full'}`;
  const now = Date.now();

  const memHit = memMatchesCache.get(memKey);
  if (!force && memHit && now - memHit.at < (useLite ? 60_000 : 25_000)) {
    return memHit.data;
  }

  const params = new URLSearchParams();
  params.set('date', effectiveDate);
  if (useLite) params.set('lite', '1');
  const url = `/api/football-matches?${params.toString()}`;

  try {
    const raw = await fetchJsonWithRetry<FootballMatchesResponse>(url, useLite ? 9000 : 12000, 1);
    const data = sanitizeNoWorldCategory(raw);
    const customLabels = getCustomLeagueLabels();
    for (const m of data.matches) {
      if (customLabels[m.leagueId]) m.leagueNameAr = customLabels[m.leagueId];
    }
    for (const lg of data.leagues || []) {
      if (customLabels[lg.id]) lg.nameAr = customLabels[lg.id];
    }
    memMatchesCache.set(memKey, { at: now, data });
    if (data.matches.length > 0) {
      saveCachedMatchesLocal(effectiveDate, data);
    }
    return data;
  } catch (err) {
    const localFallback = getCachedMatchesLocal(effectiveDate);
    if (localFallback) {
      return { ...localFallback, stale: true, fromLocalCache: true };
    }
    throw err;
  }
}

export async function fetchFootballMatchDetails(
  eventId: string,
  leagueId: string
): Promise<FootballMatchDetails> {
  const cacheKey = `${DETAILS_CACHE_PREFIX}${eventId}`;
  const url = `/api/football-match-details?eventId=${encodeURIComponent(eventId)}&league=${encodeURIComponent(leagueId || 'eng.1')}`;
  try {
    const data = await fetchJsonWithRetry<FootballMatchDetails>(url, 11000, 1);
    if (!data.ok) {
      throw new Error('لا تتوفر تفاصيل هذه المباراة حالياً');
    }
    try {
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      // ignore
    }
    return data;
  } catch {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        return JSON.parse(raw) as FootballMatchDetails;
      }
    } catch {
      // ignore
    }
    throw new Error('تعذر جلب تفاصيل المباراة حالياً — تحقق من اتصال البيانات');
  }
}

let cachedChampionships: ChampionshipItem[] | null = null;

export async function fetchChampionshipsCatalog(): Promise<ChampionshipItem[]> {
  if (cachedChampionships) return cachedChampionships;
  try {
    const data = await fetchJsonWithRetry<{ ok: boolean; championships: ChampionshipItem[] }>('/api/championships', 9000, 1);
    if (data.ok && Array.isArray(data.championships)) {
      cachedChampionships = data.championships;
      try {
        localStorage.setItem(CHAMPIONSHIPS_CACHE_KEY, JSON.stringify(data.championships));
      } catch {
        // ignore
      }
      return data.championships;
    }
  } catch {
    try {
      const raw = localStorage.getItem(CHAMPIONSHIPS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChampionshipItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          cachedChampionships = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    throw new Error('تعذر تحميل قائمة البطولات');
  }
  return [];
}

export async function fetchLeagueStandings(leagueSlug: string): Promise<LeagueStandingsResponse> {
  const cacheKey = `${STANDINGS_CACHE_PREFIX}${leagueSlug}`;
  try {
    const data = await fetchJsonWithRetry<LeagueStandingsResponse>(
      `/api/league-standings?league=${encodeURIComponent(leagueSlug)}`,
      11000,
      1
    );
    if (!data.ok) throw new Error('لا تتوفر بيانات ترتيب لهذه البطولة حالياً');
    try {
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      // ignore
    }
    return data;
  } catch {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        return JSON.parse(raw) as LeagueStandingsResponse;
      }
    } catch {
      // ignore
    }
    throw new Error('تعذر جلب جدول الترتيب والهدافين حالياً');
  }
}
