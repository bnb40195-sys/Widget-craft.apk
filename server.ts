import express from 'express';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_INSPECT_HTML_BYTES = 1536 * 1024;
const MAX_PROXY_BYTES = 150 * 1024 * 1024;

function isPublicIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b, c] = parts;
  if (a === 0) return false; // 0.0.0.0/8
  if (a === 10) return false; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return false; // 100.64.0.0/10 CGNAT
  if (a === 127) return false; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return false; // 169.254.0.0/16 link-local & metadata
  if (a === 172 && b >= 16 && b <= 31) return false; // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return false; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return false; // TEST-NET-1
  if (a === 192 && b === 168) return false; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return false; // 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return false; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return false; // TEST-NET-3
  if (a >= 224) return false; // multicast & reserved
  return true;
}

function isPublicIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  const family = net.isIP(ip);
  if (family === 4) return isPublicIpv4(ip);
  if (family === 6) {
    if (ip === '::' || ip === '::1') return false;
    if (ip.startsWith('::ffff:')) {
      const v4 = ip.slice('::ffff:'.length);
      if (net.isIP(v4) === 4) return isPublicIpv4(v4);
      const hexParts = v4.split(':');
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (Number.isFinite(hi) && Number.isFinite(lo)) {
          const reconstructed = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPublicIpv4(reconstructed);
        }
      }
      return false;
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return false; // ULA fc00::/7
    if (/^fe[89ab][0-9a-f]:/.test(ip) || ip.startsWith('fe80')) return false; // link-local fe80::/10
    if (ip.startsWith('ff')) return false; // multicast ff00::/8
    if (ip.startsWith('2001:db8:') || ip.startsWith('100::')) return false;
    return true;
  }
  return false;
}

async function validateSafeExternalUrl(rawUrl: string): Promise<URL> {
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || rawUrl.length > 2048) {
    throw new Error('INVALID_URL');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('INVALID_URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('UNSUPPORTED_SCHEME');
  }
  if (parsed.username || parsed.password) {
    throw new Error('CREDENTIALS_NOT_ALLOWED');
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('BLOCKED_HOST');
  }
  if (net.isIP(hostname)) {
    if (!isPublicIp(hostname)) throw new Error('BLOCKED_IP');
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('DNS_UNRESOLVED');
  }
  for (const rec of records) {
    if (!isPublicIp(rec.address)) {
      throw new Error('BLOCKED_IP');
    }
  }
  return parsed;
}

async function safeFetchExternal(
  rawUrl: string,
  options: { timeoutMs?: number; maxRedirects?: number; headers?: Record<string, string> } = {}
): Promise<{ response: Response; finalUrl: string }> {
  const maxRedirects = options.maxRedirects ?? 5;
  const timeoutMs = options.timeoutMs ?? 12000;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const validated = await validateSafeExternalUrl(currentUrl);
    const res = await fetch(validated.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
        Accept: '*/*',
        ...(options.headers || {}),
      },
    });

    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => {});
      const location = res.headers.get('location');
      if (!location) throw new Error(`HTTP_${res.status}`);
      currentUrl = new URL(location, validated.toString()).toString();
      continue;
    }

    return { response: res, finalUrl: validated.toString() };
  }

  throw new Error('TOO_MANY_REDIRECTS');
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function extractMetaContent(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const reA = new RegExp(
      `<meta\\b[^>]*\\b(?:property|name)=["']${escaped}["'][^>]*\\bcontent=["']([^"']{1,1000})["'][^>]*>`,
      'i'
    );
    const mA = html.match(reA);
    if (mA?.[1]) return decodeHtmlEntities(mA[1].trim());

    const reB = new RegExp(
      `<meta\\b[^>]*\\bcontent=["']([^"']{1,1000})["'][^>]*\\b(?:property|name)=["']${escaped}["'][^>]*>`,
      'i'
    );
    const mB = html.match(reB);
    if (mB?.[1]) return decodeHtmlEntities(mB[1].trim());
  }
  return null;
}

function extractHtmlTitle(html: string): string | null {
  const m = html.match(/<title\b[^>]*>([^<]{1,400})<\/title>/i);
  return m?.[1] ? decodeHtmlEntities(m[1].trim()) : null;
}

function extractMediaTagSrc(html: string): string | null {
  const patterns = [
    /<video\b[^>]*\bsrc=["']([^"']{1,1200})["']/i,
    /<source\b[^>]*\bsrc=["']([^"']{1,1200})["'][^>]*\btype=["'](?:video|audio)\//i,
    /<source\b[^>]*\bsrc=["']([^"']{1,1200}\.(?:mp4|webm|m4v|mkv|mp3|m4a|wav|flac|aac|ogg|opus)(?:\?[^"']*)?)["']/i,
    /<audio\b[^>]*\bsrc=["']([^"']{1,1200})["']/i,
    /<a\b[^>]*\bhref=["']([^"']{1,1200}\.(?:apk|xapk|apks|aab|ipa|mp4|webm|mkv|mov|mp3|flac|wav|aac|m4a|pdf|docx|doc|txt|rtf|odt|epub|mobi|zip|rar|jpg|jpeg|png|webp|tiff)(?:\?[^"']*)?)["']/i,
    /"(?:contentUrl|downloadUrl|fileUrl|videoUrl)"\s*:\s*"(https?:[^"\\]{8,1200})"/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1].replace(/\\\//g, '/').trim());
  }
  return null;
}

function resolveSafeHttpUrl(candidate: string | null | undefined, baseUrl: string): string | null {
  if (!candidate) return null;
  try {
    const resolved = new URL(candidate, baseUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractYouTubeVideoId(urlObj: URL): string | null {
  const host = urlObj.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const seg = urlObj.pathname.split('/').filter(Boolean)[0];
    return seg && /^[A-Za-z0-9_-]{6,20}$/.test(seg) ? seg : null;
  }
  if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
    const v = urlObj.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;
    const parts = urlObj.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1]) {
      return /^[A-Za-z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
    }
  }
  return null;
}

function sanitizeFileName(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || fallback).slice(0, 90);
}

async function readLimitedText(res: Response, maxBytes: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(slice);
      total += slice.byteLength;
      if (value.byteLength > remaining) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks).toString('utf8');
}

interface ServerFootballMatch {
  id: string;
  leagueId: string;
  leagueNameAr: string;
  leagueLogo: string | null;
  competitionTypeAr: string;
  roundAr: string;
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

const ESPN_LEAGUES: { slug: string; nameAr: string }[] = [
  { slug: 'eng.1', nameAr: 'الدوري الإنجليزي الممتاز' },
  { slug: 'esp.1', nameAr: 'الدوري الإسباني' },
  { slug: 'ita.1', nameAr: 'الدوري الإيطالي' },
  { slug: 'ger.1', nameAr: 'الدوري الألماني' },
  { slug: 'fra.1', nameAr: 'الدوري الفرنسي' },
  { slug: 'uefa.champions', nameAr: 'دوري أبطال أوروبا' },
  { slug: 'uefa.europa', nameAr: 'الدوري الأوروبي' },
  { slug: 'uefa.europa.conf', nameAr: 'دوري المؤتمر الأوروبي' },
  { slug: 'ksa.1', nameAr: 'دوري روشن السعودي' },
  { slug: 'ksa.kings.cup', nameAr: 'كأس خادم الحرمين الشريفين' },
  { slug: 'afc.champions', nameAr: 'دوري أبطال آسيا للنخبة' },
  { slug: 'caf.champions', nameAr: 'دوري أبطال أفريقيا' },
  { slug: 'eng.fa', nameAr: 'كأس الاتحاد الإنجليزي' },
  { slug: 'eng.league_cup', nameAr: 'كأس الرابطة الإنجليزية' },
  { slug: 'esp.copa_del_rey', nameAr: 'كأس ملك إسبانيا' },
  { slug: 'ita.coppa_italia', nameAr: 'كأس إيطاليا' },
  { slug: 'ger.dfb_pokal', nameAr: 'كأس ألمانيا' },
  { slug: 'fra.coupe_de_france', nameAr: 'كأس فرنسا' },
  { slug: 'ned.1', nameAr: 'الدوري الهولندي الممتاز' },
  { slug: 'eng.2', nameAr: 'دوري البطولة الإنجليزية' },
  { slug: 'por.1', nameAr: 'الدوري البرتغالي الممتاز' },
  { slug: 'tur.1', nameAr: 'الدوري التركي الممتاز' },
  { slug: 'bel.1', nameAr: 'الدوري البلجيكي الممتاز' },
  { slug: 'sco.1', nameAr: 'الدوري الاسكتلندي الممتاز' },
  { slug: 'arg.1', nameAr: 'الدوري الأرجنتيني' },
  { slug: 'bra.1', nameAr: 'الدوري البرازيلي' },
  { slug: 'usa.1', nameAr: 'الدوري الأمريكي' },
];

const LITE_LEAGUE_SLUGS = new Set([
  'eng.1',
  'esp.1',
  'ita.1',
  'ger.1',
  'fra.1',
  'uefa.champions',
  'uefa.europa',
  'ksa.1',
  'afc.champions',
  'caf.champions',
]);

export interface ChampionshipCatalogEntry {
  slug: string;
  nameAr: string;
  subtitleAr: string;
  category: 'clubs' | 'nations' | 'youth';
  isTop: boolean;
  logoUrl: string;
}

const WIKI_PROXY = (url: string) => `/api/football-img?url=${encodeURIComponent(url)}`;

const CHAMPIONSHIPS_CATALOG: ChampionshipCatalogEntry[] = [
  // Top Championships (أهم البطولات)
  { slug: 'uefa.champions', nameAr: 'دوري أبطال أوروبا', subtitleAr: 'أندية · أوروبا', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2.png' },
  { slug: 'eng.1', nameAr: 'الدوري الإنجليزي', subtitleAr: 'الممتاز', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png' },
  { slug: 'esp.1', nameAr: 'الدوري الإسباني', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/15.png' },
  { slug: 'ita.1', nameAr: 'الدوري الإيطالي', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png' },
  { slug: 'ksa.1', nameAr: 'دوري روشن السعودي', subtitleAr: 'الممتاز', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2488.png' },
  { slug: 'ksa.kings.cup', nameAr: 'كأس خادم الحرمين الشريفين', subtitleAr: 'السعودية', category: 'clubs', isTop: true, logoUrl: WIKI_PROXY('https://upload.wikimedia.org/wikipedia/en/d/d0/King_Cup.png') },
  { slug: 'afc.champions', nameAr: 'دوري أبطال آسيا للنخبة', subtitleAr: 'أندية · آسيا', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2200.png' },
  { slug: 'fra.1', nameAr: 'الدوري الفرنسي', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/9.png' },
  { slug: 'ger.1', nameAr: 'الدوري الألماني', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/10.png' },
  { slug: 'uefa.super_cup', nameAr: 'كأس السوبر الأوروبي', subtitleAr: 'أوروبا', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1272.png' },
  { slug: 'uefa.europa', nameAr: 'الدوري الأوروبي', subtitleAr: 'أندية · أوروبا', category: 'clubs', isTop: true, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2310.png' },
  // Global & Continental Nations (منتخبات)
  { slug: 'fifa.world', nameAr: 'كأس العالم', subtitleAr: 'منتخبات · عالمي', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/4.png' },
  { slug: 'uefa.euro', nameAr: 'كأس أمم أوروبا', subtitleAr: 'يورو', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/74.png' },
  { slug: 'conmebol.america', nameAr: 'كوبا أمريكا', subtitleAr: 'أمريكا الجنوبية', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/83.png' },
  { slug: 'caf.nations', nameAr: 'كأس أمم أفريقيا', subtitleAr: 'منتخبات · أفريقيا', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/76.png' },
  { slug: 'afc.asian.cup', nameAr: 'كأس آسيا', subtitleAr: 'منتخبات · آسيا', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/combiner/i?img=/i/leaguelogos/soccer/500/2243.png' },
  { slug: 'uefa.nations', nameAr: 'دوري الأمم الأوروبية', subtitleAr: 'أوروبا', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2395.png' },
  { slug: 'global.finalissima', nameAr: 'كأس أوروبا أمريكا الجنوبية', subtitleAr: 'فيناليسيما', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/74.png' },
  { slug: 'global.gulf_cup', nameAr: 'كأس الخليج العربي', subtitleAr: 'الخليج', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/combiner/i?img=/i/leaguelogos/soccer/500/2243.png' },
  { slug: 'concacaf.gold', nameAr: 'الكأس الذهبية كونكاكاف', subtitleAr: 'أمريكا الشمالية', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/59.png' },
  { slug: 'concacaf.nations.league', nameAr: 'دوري أمم الكونكاكاف', subtitleAr: 'أمريكا الشمالية', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2406.png' },
  { slug: 'fifa.olympics', nameAr: 'أولمبياد كرة القدم', subtitleAr: 'رجال', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/71.png' },
  { slug: 'caf.championship', nameAr: 'بطولة أمم أفريقيا للمحليين', subtitleAr: 'أفريقيا', category: 'nations', isTop: false, logoUrl: WIKI_PROXY('https://upload.wikimedia.org/wikipedia/en/5/5f/African_Nations_Championship_official_logo.png') },
  { slug: 'fifa.worldq.uefa', nameAr: 'تصفيات كأس العالم أوروبا', subtitleAr: 'أوروبا', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/67.png' },
  { slug: 'fifa.worldq.afc', nameAr: 'تصفيات كأس العالم آسيا', subtitleAr: 'آسيا', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/62.png' },
  { slug: 'fifa.worldq.caf', nameAr: 'تصفيات كأس العالم أفريقيا', subtitleAr: 'أفريقيا', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/63.png' },
  { slug: 'fifa.worldq.conmebol', nameAr: 'تصفيات كأس العالم أمريكا الجنوبية', subtitleAr: 'أمريكا الجنوبية', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/65.png' },
  { slug: 'fifa.worldq.concacaf', nameAr: 'تصفيات كأس العالم أمريكا الشمالية', subtitleAr: 'كونكاكاف', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/64.png' },
  { slug: 'fifa.friendly', nameAr: 'وديات منتخبات', subtitleAr: 'دولية', category: 'nations', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/4.png' },
  // Clubs Cups & Continental Clubs (أندية)
  { slug: 'fifa.cwc', nameAr: 'كأس العالم للأندية', subtitleAr: 'أندية · عالمي', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1932.png' },
  { slug: 'fifa.intercontinental_cup', nameAr: 'كأس القارات للأندية', subtitleAr: 'إنتركونتيننتال', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1932.png' },
  { slug: 'uefa.europa.conf', nameAr: 'دوري المؤتمر الأوروبي', subtitleAr: 'أندية · أوروبا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/20296.png' },
  { slug: 'caf.champions', nameAr: 'دوري أبطال أفريقيا', subtitleAr: 'أندية · أفريقيا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2391.png' },
  { slug: 'caf.confed', nameAr: 'كأس الكونفيدرالية الأفريقية', subtitleAr: 'أندية · أفريقيا', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://upload.wikimedia.org/wikipedia/en/5/50/CAF-Confederation-Cup.png') },
  { slug: 'afc.cup', nameAr: 'دوري أبطال آسيا ٢', subtitleAr: 'أندية · آسيا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2243.png' },
  { slug: 'conmebol.libertadores', nameAr: 'كوبا ليبرتادوريس', subtitleAr: 'أمريكا الجنوبية', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/58.png' },
  { slug: 'conmebol.sudamericana', nameAr: 'كوبا سود أمريكانا', subtitleAr: 'أمريكا الجنوبية', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1208.png' },
  { slug: 'conmebol.recopa', nameAr: 'ريكوبا سود أمريكانا', subtitleAr: 'أمريكا الجنوبية', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2335.png' },
  { slug: 'concacaf.champions', nameAr: 'كأس أبطال الكونكاكاف', subtitleAr: 'أمريكا الشمالية', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2298.png' },
  { slug: 'eng.fa', nameAr: 'كأس الاتحاد الإنجليزي', subtitleAr: 'إنجلترا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/40.png' },
  { slug: 'eng.league_cup', nameAr: 'كأس الرابطة الإنجليزية', subtitleAr: 'للمحترفين', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/41.png' },
  { slug: 'eng.charity', nameAr: 'درع الاتحاد الإنجليزي', subtitleAr: 'إنجلترا', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://thumb.wikimedia.org/wikipedia/en/thumb/d/d6/FA_Community_Shield_logo.svg/330px-FA_Community_Shield_logo.svg.png') },
  { slug: 'eng.2', nameAr: 'تشامبيونشيب', subtitleAr: 'البطولة الإنجليزية', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/24.png' },
  { slug: 'esp.copa_del_rey', nameAr: 'كأس ملك إسبانيا', subtitleAr: 'إسبانيا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/80.png' },
  { slug: 'esp.super_cup', nameAr: 'كأس السوبر الإسباني', subtitleAr: 'إسبانيا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/431.png' },
  { slug: 'esp.2', nameAr: 'الدوري الإسباني الدرجة الثانية', subtitleAr: 'إسبانيا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/107.png' },
  { slug: 'ita.coppa_italia', nameAr: 'كأس إيطاليا', subtitleAr: 'إيطاليا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2192.png' },
  { slug: 'ita.2', nameAr: 'الدوري الإيطالي الدرجة الثانية', subtitleAr: 'الدرجة B', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/99.png' },
  { slug: 'ger.dfb_pokal', nameAr: 'كأس ألمانيا', subtitleAr: 'ألمانيا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2061.png' },
  { slug: 'ger.2', nameAr: 'الدوري الألماني الدرجة الثانية', subtitleAr: 'ألمانيا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/97.png' },
  { slug: 'fra.coupe_de_france', nameAr: 'كأس فرنسا', subtitleAr: 'فرنسا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/182.png' },
  { slug: 'fra.2', nameAr: 'الدوري الفرنسي الدرجة الثانية', subtitleAr: 'فرنسا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/96.png' },
  { slug: 'ned.1', nameAr: 'الدوري الهولندي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/11.png' },
  { slug: 'ned.cup', nameAr: 'كأس هولندا', subtitleAr: 'هولندا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2196.png' },
  { slug: 'ned.2', nameAr: 'الدوري الهولندي الدرجة الأولى', subtitleAr: 'هولندا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/105.png' },
  { slug: 'por.1', nameAr: 'الدوري البرتغالي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/14.png' },
  { slug: 'tur.1', nameAr: 'الدوري التركي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/18.png' },
  { slug: 'bel.1', nameAr: 'الدوري البلجيكي', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/6.png' },
  { slug: 'rus.1', nameAr: 'الدوري الروسي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/106.png' },
  { slug: 'sco.1', nameAr: 'الدوري الإسكتلندي', subtitleAr: 'للمحترفين', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/45.png' },
  { slug: 'gre.1', nameAr: 'الدوري اليوناني', subtitleAr: 'السوبر', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/98.png' },
  { slug: 'aut.1', nameAr: 'الدوري النمساوي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/5.png' },
  { slug: 'usa.1', nameAr: 'الدوري الأمريكي', subtitleAr: 'MLS', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/19.png' },
  { slug: 'usa.open', nameAr: 'كأس الولايات المتحدة المفتوحة', subtitleAr: 'الولايات المتحدة', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/69.png' },
  { slug: 'concacaf.leagues.cup', nameAr: 'كأس الدوريات', subtitleAr: 'أمريكا الشمالية', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2410.png' },
  { slug: 'mex.1', nameAr: 'الدوري المكسيكي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/22.png' },
  { slug: 'arg.1', nameAr: 'الدوري الأرجنتيني', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1.png' },
  { slug: 'bra.1', nameAr: 'الدوري البرازيلي', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/85.png' },
  { slug: 'col.1', nameAr: 'الدوري الكولومبي', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1543.png' },
  { slug: 'chi.1', nameAr: 'الدوري التشيلي', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/86.png' },
  { slug: 'per.1', nameAr: 'الدوري البيروفي', subtitleAr: 'الدرجة الأولى', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1813.png' },
  { slug: 'uru.1', nameAr: 'الدوري الأوروغوياني', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1592.png' },
  { slug: 'eng.3', nameAr: 'الدوري الإنجليزي الدرجة الأولى', subtitleAr: 'ليغ ون', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/25.png' },
  { slug: 'eng.4', nameAr: 'الدوري الإنجليزي الدرجة الثانية', subtitleAr: 'ليغ تو', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/26.png' },
  { slug: 'swe.1', nameAr: 'الدوري السويدي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/16.png' },
  { slug: 'den.1', nameAr: 'الدوري الدنماركي', subtitleAr: 'سوبر ليغا', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/3F_Superliga_Logo_2024.png/330px-3F_Superliga_Logo_2024.png') },
  { slug: 'nor.1', nameAr: 'الدوري النرويجي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/106.png' },
  { slug: 'ita.super_cup', nameAr: 'كأس السوبر الإيطالي', subtitleAr: 'إيطاليا', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://thumb.wikimedia.org/wikipedia/en/thumb/8/87/Supercoppa_Italiana_logo.svg/330px-Supercoppa_Italiana_logo.svg.png') },
  { slug: 'ger.super_cup', nameAr: 'كأس السوبر الألماني', subtitleAr: 'ألمانيا', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://thumb.wikimedia.org/wikipedia/en/thumb/1/15/Franz_Beckenbauer_Supercup_logo.svg/330px-Franz_Beckenbauer_Supercup_logo.svg.png') },
  { slug: 'fra.super_cup', nameAr: 'كأس السوبر الفرنسي', subtitleAr: 'فرنسا', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Troph%C3%A9e_des_Champions_logo_%282024%29.svg/330px-Troph%C3%A9e_des_Champions_logo_%282024%29.svg.png') },
  { slug: 'ned.supercup', nameAr: 'كأس السوبر الهولندي', subtitleAr: 'هولندا', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2196.png' },
  { slug: 'por.taca.portugal', nameAr: 'كأس البرتغال', subtitleAr: 'البرتغال', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Ta%C3%A7a_de_Portugal_Trophy.svg/330px-Ta%C3%A7a_de_Portugal_Trophy.svg.png') },
  { slug: 'rsa.1', nameAr: 'الدوري الجنوب أفريقي', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: WIKI_PROXY('https://thumb.wikimedia.org/wikipedia/en/thumb/8/82/Betway_Premiership_Logo.jpg/330px-Betway_Premiership_Logo.jpg') },
  { slug: 'chn.1', nameAr: 'الدوري الصيني', subtitleAr: 'السوبر', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2350.png' },
  { slug: 'ind.1', nameAr: 'الدوري الهندي', subtitleAr: 'السوبر', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2334.png' },
  { slug: 'jpn.1', nameAr: 'الدوري الياباني', subtitleAr: 'الممتاز', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2199.png' },
  { slug: 'aus.1', nameAr: 'الدوري الأسترالي', subtitleAr: 'الدرجة A', category: 'clubs', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/1308.png' },
  // Youth Categories (فئات سنية - رجال فقط)
  { slug: 'fifa.world.u20', nameAr: 'كأس العالم للشباب', subtitleAr: 'تحت ٢٠ سنة', category: 'youth', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2285.png' },
  { slug: 'fifa.world.u17', nameAr: 'كأس العالم للناشئين', subtitleAr: 'تحت ١٧ سنة', category: 'youth', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2288.png' },
  { slug: 'uefa.euro_u21', nameAr: 'بطولة أوروبا تحت ٢١ سنة', subtitleAr: 'أوروبا', category: 'youth', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2284.png' },
  { slug: 'uefa.euro.u19', nameAr: 'بطولة أوروبا تحت ١٩ سنة', subtitleAr: 'أوروبا', category: 'youth', isTop: false, logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2297.png' },
];

function isWomensCompetition(slug?: string, name?: string): boolean {
  const s = `${slug || ''} ${name || ''}`.toLowerCase();
  return (
    /(^|[._-])(w|wwc|nwsl|weuro|wchampions|uwcl|wsl|wworldq|wwcq|wleague)([._-]|$)/.test(s) ||
    /liga[\s._-]*f\b|english[\s._-]*wsl|wsl[\s._-]*players|women'?s|woman|womens|ladies|lionesses|femenina|femenino|femenil|femminile|féminine|feminine|feminino|frauen|dames|vrouwen|damallsvenskan|reina|shebelieves|pinatar/.test(s) ||
    s.includes('سيدات')
  );
}

const CLUB_NAME_AR: Record<string, string> = {
  // Spain
  'Real Madrid': 'ريال مدريد',
  Barcelona: 'برشلونة',
  'FC Barcelona': 'برشلونة',
  'Atletico Madrid': 'أتلتيكو مدريد',
  'Atlético Madrid': 'أتلتيكو مدريد',
  Sevilla: 'إشبيلية',
  Valencia: 'فالنسيا',
  Villarreal: 'فياريال',
  'Real Betis': 'ريال بيتيس',
  'Real Sociedad': 'ريال سوسيداد',
  'Athletic Club': 'أتلتيك بلباو',
  'Athletic Bilbao': 'أتلتيك بلباو',
  Girona: 'جيرونا',
  Osasuna: 'أوساسونا',
  Getafe: 'خيتافي',
  'Celta Vigo': 'سيلتا فيغو',
  Mallorca: 'مايوركا',
  'Rayo Vallecano': 'رايو فاييكانو',
  'Las Palmas': 'لاس بالماس',
  Alaves: 'ديبورتيفو ألافيس',
  'Deportivo Alaves': 'ديبورتيفو ألافيس',
  Espanyol: 'إسبانيول',
  Leganes: 'ليغانيس',
  'Real Valladolid': 'ريال بلد الوليد',
  'Racing Santander': 'راسينغ سانتاندير',
  Levante: 'ليفانتي',
  Elche: 'إلتشي',
  'Real Oviedo': 'ريال أوفييدو',
  Cadiz: 'قادش',
  Granada: 'غرناطة',
  Almeria: 'ألميريا',
  // England
  Arsenal: 'أرسنال',
  Liverpool: 'ليفربول',
  'Manchester City': 'مانشستر سيتي',
  'Manchester United': 'مانشستر يونايتد',
  Chelsea: 'تشيلسي',
  'Tottenham Hotspur': 'توتنهام هوتسبير',
  Tottenham: 'توتنهام',
  'Newcastle United': 'نيوكاسل يونايتد',
  'Aston Villa': 'أستون فيلا',
  'AFC Bournemouth': 'بورنموث',
  Bournemouth: 'بورنموث',
  Brentford: 'برينتفورد',
  'Brighton & Hove Albion': 'برايتون',
  Brighton: 'برايتون',
  'Crystal Palace': 'كريستال بالاس',
  Everton: 'إيفرتون',
  Fulham: 'فولهام',
  'Ipswich Town': 'إيبسويتش تاون',
  'Leicester City': 'ليستر سيتي',
  'Nottingham Forest': 'نوتينغهام فورست',
  Southampton: 'ساوثهامبتون',
  'West Ham United': 'وست هام يونايتد',
  'Wolverhampton Wanderers': 'وولفرهامبتون',
  Wolves: 'وولفرهامبتون',
  'Leeds United': 'ليدز يونايتد',
  Sunderland: 'سندرلاند',
  Burnley: 'بيرنلي',
  'Sheffield United': 'شيفيلد يونايتد',
  'Coventry City': 'كوفنتري سيتي',
  'Hull City': 'هال سيتي',
  Hull: 'هال سيتي',
  'West Bromwich Albion': 'وست بروميتش ألبيون',
  Middlesbrough: 'ميدلزبره',
  'Norwich City': 'نورويتش سيتي',
  Watford: 'واتفورد',
  'Sheffield Wednesday': 'شيفيلد وينزداي',
  'Blackburn Rovers': 'بلاكبيرن روفرز',
  'Bristol City': 'بريستول سيتي',
  Millwall: 'ميلوول',
  'Queens Park Rangers': 'كوينز بارك رينجرز',
  'Stoke City': 'ستوك سيتي',
  'Swansea City': 'سوانزي سيتي',
  'Preston North End': 'بريستون نورث إند',
  'Luton Town': 'لوتون تاون',
  'Cardiff City': 'كارديف سيتي',
  'Birmingham City': 'برمنغهام سيتي',
  'Derby County': 'ديربي كاونتي',
  'Oxford United': 'أكسفورد يونايتد',
  'Plymouth Argyle': 'بليموث أرجايل',
  Portsmouth: 'بورتسموث',
  // Germany
  'Bayern Munich': 'بايرن ميونخ',
  'Borussia Dortmund': 'بوروسيا دورتموند',
  'Bayer Leverkusen': 'باير ليفركوزن',
  'RB Leipzig': 'لايبزيغ',
  'VfB Stuttgart': 'شتوتغارت',
  'Eintracht Frankfurt': 'آينتراخت فرانكفورت',
  'SC Freiburg': 'فرايبورغ',
  'VfL Wolfsburg': 'فولفسبورغ',
  'Borussia Monchengladbach': 'بوروسيا مونشنغلادباخ',
  'Werder Bremen': 'فيردر بريمن',
  'Union Berlin': 'يونيون برلين',
  'FC Augsburg': 'أوغسبورغ',
  'TSG Hoffenheim': 'هوفنهايم',
  Hoffenheim: 'هوفنهايم',
  'Mainz 05': 'ماينتس 05',
  'FSV Mainz 05': 'ماينتس 05',
  '1. FSV Mainz 05': 'ماينتس 05',
  'VfL Bochum': 'بوخوم',
  '1. FC Heidenheim': 'هايدنهايم',
  'FC St. Pauli': 'سانت باولي',
  'Holstein Kiel': 'هولشتاين كيل',
  'Hamburger SV': 'هامبورغ',
  'FC Cologne': 'كولن',
  '1. FC Köln': 'كولن',
  'Schalke 04': 'شالكه 04',
  'Hertha Berlin': 'هرتا برلين',
  // France
  'Paris Saint-Germain': 'باريس سان جيرمان',
  PSG: 'باريس سان جيرمان',
  Marseille: 'مارسيليا',
  'Olympique Marseille': 'أولمبيك مارسيليا',
  Monaco: 'موناكو',
  'AS Monaco': 'موناكو',
  Lille: 'ليل',
  Lyon: 'أولمبيك ليون',
  'Olympique Lyonnais': 'أولمبيك ليون',
  Nice: 'نيس',
  Lens: 'لانس',
  'RC Lens': 'لانس',
  Rennes: 'ستاد رين',
  'Stade Rennais': 'ستاد رين',
  Strasbourg: 'ستراسبورغ',
  'RC Strasbourg': 'ستراسبورغ',
  Nantes: 'نانت',
  'FC Nantes': 'نانت',
  Toulouse: 'تولوز',
  'Toulouse FC': 'تولوز',
  Montpellier: 'مونبلييه',
  'Stade Brestois': 'ستاد بريست',
  Brest: 'ستاد بريست',
  'Stade de Reims': 'ستاد ريمس',
  Reims: 'ستاد ريمس',
  'Saint-Etienne': 'سانت إتيان',
  'AS Saint-Etienne': 'سانت إتيان',
  Angers: 'أنجيه',
  'Angers SCO': 'أنجيه',
  Auxerre: 'أوكسير',
  'Le Havre': 'لوهافر',
  'Le Havre AC': 'لوهافر',
  Lorient: 'لوريان',
  'FC Lorient': 'لوريان',
  Metz: 'ميتز',
  'FC Metz': 'ميتز',
  'Clermont Foot': 'كليرمون فوت',
  'Paris FC': 'باريس إف سي',
  'Red Star FC 93': 'ريد ستار',
  'Red Star': 'ريد ستار',
  'AS Cannes': 'كان',
  Cannes: 'كان',
  Rouen: 'روان',
  'FC Rouen': 'روان',
  Nimes: 'نيم',
  'Nimes Olympique': 'نيم أولمبيك',
  Bayonne: 'بايون',
  'Aviron Bayonnais': 'بايون',
  'Stade Bordelais': 'ستاد بوردولي',
  'Versailles 78': 'فرساي',
  'FC Versailles': 'فرساي',
  Pontarlier: 'بونتارلييه',
  Oberlauterbach: 'أوبرلاوترباخ',
  Bordeaux: 'بوردو',
  Guingamp: 'غانغون',
  Caen: 'كان',
  Bastia: 'باستيا',
  Troyes: 'تروا',
  Sochaux: 'سوشو',
  // Italy
  'Inter Milan': 'إنتر ميلان',
  Internazionale: 'إنتر ميلان',
  'AC Milan': 'ميلان',
  Milan: 'ميلان',
  Juventus: 'يوفنتوس',
  Napoli: 'نابولي',
  'AS Roma': 'روما',
  Roma: 'روما',
  Lazio: 'لاتسيو',
  Atalanta: 'أتالانتا',
  Fiorentina: 'فيورنتينا',
  Bologna: 'بولونيا',
  Torino: 'تورينو',
  Udinese: 'أودينيزي',
  Lecce: 'ليتشي',
  'US Lecce': 'ليتشي',
  Frosinone: 'فروسينوني',
  Genoa: 'جنوى',
  Cagliari: 'كالياري',
  Empoli: 'إمبولي',
  'Hellas Verona': 'هيلاس فيرونا',
  Verona: 'هيلاس فيرونا',
  Monza: 'مونزا',
  Parma: 'بارما',
  Como: 'كومو',
  Venezia: 'فينيتسيا',
  Sassuolo: 'ساسولو',
  Salernitana: 'ساليرنيتانا',
  Sampdoria: 'سامبدوريا',
  Palermo: 'باليرمو',
  Cremonese: 'كريمونيزي',
  Pisa: 'بيزا',
  Spezia: 'سبيزيا',
  // Netherlands, Belgium, Portugal, Turkey, Scotland
  Ajax: 'أياكس أمستردام',
  PSV: 'آيندهوفن',
  'PSV Eindhoven': 'آيندهوفن',
  Feyenoord: 'فينورد',
  'AZ Alkmaar': 'ألكمار',
  'FC Twente': 'تفينتي',
  'FC Utrecht': 'أوتريخت',
  'FC Groningen': 'غرونينغن',
  Heerenveen: 'هيرينفين',
  'SC Heerenveen': 'هيرينفين',
  'NEC Nijmegen': 'إن إي سي نيميخن',
  'Go Ahead Eagles': 'غو أهيد إيغلز',
  'Sparta Rotterdam': 'سبارتا روتردام',
  'Fortuna Sittard': 'فورتونا سيتارد',
  'PEC Zwolle': 'زفوله',
  'Heracles Almelo': 'هيراكليس ألميلو',
  'RKC Waalwijk': 'فالفيك',
  'Almere City': 'ألميري سيتي',
  'NAC Breda': 'ناك بريدا',
  Telstar: 'تلستار',
  'SC Telstar': 'تلستار',
  'Willem II': 'فيليم الثاني',
  'FC Emmen': 'إيمين',
  'Helmond Sport': 'هيلموند سبورت',
  'SC Cambuur': 'كامبور',
  'ADO Den Haag': 'أدو دين هاغ',
  'De Graafschap': 'دي غرافشاب',
  'VVV-Venlo': 'فينلو',
  'Roda JC Kerkrade': 'رودا كيركراده',
  'FC Dordrecht': 'دوردريخت',
  'FC Den Bosch': 'دين بوش',
  'FC Eindhoven': 'إف سي آيندهوفن',
  'MVV Maastricht': 'ماستريخت',
  'TOP Oss': 'توب أوس',
  Vitesse: 'فيتيسه',
  'Jong Ajax': 'شباب أياكس',
  'Jong PSV': 'شباب آيندهوفن',
  'Jong AZ': 'شباب ألكمار',
  'Jong FC Utrecht': 'شباب أوتريخت',
  // Belgium
  'Club Brugge': 'كلوب بروج',
  Anderlecht: 'أندرلخت',
  'RSC Anderlecht': 'أندرلخت',
  Genk: 'جينك',
  'KRC Genk': 'جينك',
  Gent: 'جينت',
  'KAA Gent': 'جينت',
  Antwerp: 'رويال أنتويرب',
  'Royal Antwerp': 'رويال أنتويرب',
  'OH Leuven': 'آود هيفرلي لوفين',
  'Oud-Heverlee Leuven': 'آود هيفرلي لوفين',
  'Standard Liege': 'ستاندارد لييج',
  'Union St.-Gilloise': 'يونيون سان جيلواز',
  'Union SG': 'يونيون سان جيلواز',
  Charleroi: 'شارلروا',
  Mechelen: 'ميخلين',
  'Cercle Brugge': 'سيركل بروج',
  // Portugal
  Benfica: 'بنفيكا',
  Porto: 'بورتو',
  'FC Porto': 'بورتو',
  'Sporting CP': 'سبورتينغ لشبونة',
  Braga: 'سبورتينغ براغا',
  'SC Braga': 'سبورتينغ براغا',
  'Vitoria de Guimaraes': 'فيتوريا غيماريش',
  Boavista: 'بوافيستا',
  Famalicao: 'فاماليكاو',
  'Rio Ave': 'ريو آفي',
  'Estoril Praia': 'إستوريل',
  // Turkey
  Galatasaray: 'غلطة سراي',
  Fenerbahce: 'فنربخشة',
  Besiktas: 'بشكتاش',
  Trabzonspor: 'طرابزون سبور',
  'Istanbul Basaksehir': 'إسطنبول باشاك شهير',
  Basaksehir: 'باشاك شهير',
  Goztepe: 'غوزتيبي',
  Kasimpasa: 'قاسم باشا',
  'Amed SFK': 'آمد سبور',
  Samsunspor: 'سامسون سبور',
  Eyupspor: 'أيوب سبور',
  Sivasspor: 'سيفاس سبور',
  Konyaspor: 'قونيا سبور',
  Antalyaspor: 'أنطاليا سبور',
  Alanyaspor: 'ألانيا سبور',
  Rizespor: 'ريزه سبور',
  Kayserispor: 'قيصري سبور',
  Gaziantep: 'غازي عنتاب',
  'Adana Demirspor': 'أضنة دمير سبور',
  // Scotland & Others
  Celtic: 'سلتيك',
  Rangers: 'رينجرز',
  'Red Bull Salzburg': 'ريد بول سالزبورغ',
  'Sturm Graz': 'شتورم غراتس',
  'Olympiacos': 'أولمبياكوس',
  Panathinaikos: 'باناثينايكوس',
  PAOK: 'باوك',
  'Shakhtar Donetsk': 'شاختار دونيتسك',
  'Dynamo Kyiv': 'دينامو كييف',
  'Sparta Prague': 'سبارتا براغ',
  'Slavia Prague': 'سلافيا براغ',
  'Red Star Belgrade': 'النجم الأحمر بلغراد',
  'Dinamo Zagreb': 'دينامو زغرب',
  'Young Boys': 'يانغ بويز',
  'FC Basel': 'بازل',
  'FC Copenhagen': 'كوبنهاغن',
  'FC Midtjylland': 'ميتييلاند',
  'Bodo/Glimt': 'بودو/غليمت',
  // Arab, Saudi, Egyptian, Moroccan, Tunisian, Algerian, African Clubs
  'Al Hilal': 'الهلال',
  'Al-Hilal': 'الهلال',
  'Al Hilal Saudi': 'الهلال السعودي',
  'Al Hilal Omdurman': 'الهلال السوداني',
  'Al-Hilal Omdurman': 'الهلال السوداني',
  'Al Merrikh': 'المريخ السوداني',
  'Al Nassr': 'النصر',
  'Al-Nassr': 'النصر',
  'Al Ittihad': 'الاتحاد',
  'Al-Ittihad': 'الاتحاد',
  'Al Ahli': 'الأهلي السعودي',
  'Al-Ahli': 'الأهلي السعودي',
  'Al Shabab': 'الشباب',
  'Al-Shabab': 'الشباب',
  'Al Ettifaq': 'الاتفاق',
  'Al-Ettifaq': 'الاتفاق',
  'Al Fateh': 'الفتح',
  'Al Taawoun': 'التعاون',
  'Al-Taawoun': 'التعاون',
  'Al Qadsiah': 'القادسية',
  'Al-Qadsiah': 'القادسية',
  'Al Wehda': 'الوحدة',
  'Al Khaleej': 'الخليج',
  'Al-Khaleej': 'الخليج',
  'Al Raed': 'الرائد',
  'Al Riyadh': 'الرياض',
  'Al Fayha': 'الفيحاء',
  'Al Faisaly': 'الفيصلي',
  'Al-Faisaly': 'الفيصلي',
  'Al Diriyah': 'الدرعية',
  'Al-Diriyah': 'الدرعية',
  'Al Hazem': 'الحزم',
  'Al Okhdood': 'الأخدود',
  'Al Orobah': 'العروبة',
  'Al Kholood': 'الخلود',
  'Al Tai': 'الطائي',
  'Al Batin': 'الباطن',
  'Al Adalah': 'العدالة',
  Damac: 'ضمك',
  Abha: 'أبها',
  Neom: 'نيوم',
  'NEOM SC': 'نيوم',
  'Al Ahly': 'الأهلي المصري',
  'Al-Ahly': 'الأهلي المصري',
  'Al Ahly SC': 'الأهلي المصري',
  Zamalek: 'الزمالك',
  'Zamalek SC': 'الزمالك',
  Pyramids: 'بيراميدز',
  'Pyramids FC': 'بيراميدز',
  'Al Masry': 'المصري البورسعيدي',
  Ismaily: 'الإسماعيلي',
  'El Gouna': 'الجونة',
  'Modern Sport': 'مودرن سبورت',
  'Ceramica Cleopatra': 'سيراميكا كليوباترا',
  ENPPI: 'إنبي',
  Smouha: 'سموحة',
  'Al Ittihad Alexandria': 'الاتحاد السكندري',
  'ZED FC': 'زد إف سي',
  'Petrojet': 'بتروجيت',
  'Ghazl El Mahalla': 'غزل المحلة',
  'Wydad Casablanca': 'الوداد الرياضي',
  'Wydad AC': 'الوداد الرياضي',
  'Raja Casablanca': 'الرجاء الرياضي',
  'Raja CA': 'الرجاء الرياضي',
  'RSB Berkane': 'نهضة بركان',
  'RS Berkane': 'نهضة بركان',
  'AS FAR Rabat': 'الجيش الملكي',
  'FAR Rabat': 'الجيش الملكي',
  'FUS Rabat': 'الفتح الرباطي',
  'MAS Fes': 'المغرب الفاسي',
  'OC Safi': 'أولمبيك آسفي',
  'Hassania Agadir': 'حسنية أكادير',
  'Ittihad Tanger': 'اتحاد طنجة',
  'Esperance de Tunis': 'الترجي التونسي',
  'Esperance Sportive de Tunis': 'الترجي التونسي',
  'ES Tunis': 'الترجي التونسي',
  'Etoile du Sahel': 'النجم الساحلي',
  'Club Africain': 'النادي الإفريقي',
  'CS Sfaxien': 'النادي الصفاقسي',
  'US Monastir': 'الاتحاد المنستيري',
  'Stade Tunisien': 'الملعب التونسي',
  'MC Alger': 'مولودية الجزائر',
  'CR Belouizdad': 'شباب بلوزداد',
  'USM Alger': 'اتحاد العاصمة',
  'JS Kabylie': 'شبيبة القبائل',
  'ES Setif': 'وفاق سطيف',
  'CS Constantine': 'شباب قسنطينة',
  'Paradou AC': 'بارادو',
  'MC Oran': 'مولودية وهران',
  'Al Sadd': 'السد',
  'Al-Sadd': 'السد',
  'Al Duhail': 'الدحيل',
  'Al Rayyan': 'الريان',
  'Al Gharafa': 'الغرافة',
  'Al Wakrah': 'الوكرة',
  'Al Arabi': 'العربي',
  'Al Ain': 'العين',
  'Al-Ain': 'العين',
  'Shabab Al Ahli': 'شباب أهلي دبي',
  'Al Wasl': 'الوصل',
  'Al Jazira': 'الجزيرة',
  'Al Wahda': 'الوحدة الإماراتي',
  Sharjah: 'الشارقة',
  'Al Nasr': 'النصر الإماراتي',
  'Al Shorta': 'الشرطة',
  'Al Quwa Al Jawiya': 'القوة الجوية',
  'Al Zawraa': 'الزوراء',
  'Al Wihdat': 'الوحدات',
  'Al Hussein': 'الحسين إربد',
  'Kuwait SC': 'الكويت',
  'Al Qadsia Kuwait': 'القادسية الكويتي',
  'Al Ahly Tripoli': 'الأهلي طرابلس',
  'Al Ittihad Tripoli': 'الاتحاد الليبي',
  'Petro de Luanda': 'بترو أتلتيكو',
  'Atletico Petroleos de Luanda': 'بترو أتلتيكو',
  'Mamelodi Sundowns': 'ماميلودي صن داونز',
  'Orlando Pirates': 'أورلاندو بايرتس',
  'Kaizer Chiefs': 'كايزر تشيفز',
  'TP Mazembe': 'تي بي مازيمبي',
  'Simba SC': 'سيمبا',
  'Young Africans': 'يانغ أفريكانز',
  'ASEC Mimosas': 'أسيك ميموزا',
  'Stade Malien': 'الملعب المالي',
  'Rivers United': 'ريفرز يونايتد',
  'Enyimba': 'إنييمبا',
  // Americas & MLS
  'Inter Miami CF': 'إنتر ميامي',
  'Inter Miami': 'إنتر ميامي',
  LAFC: 'لوس أنجلوس إف سي',
  'LA Galaxy': 'لوس أنجلوس غالاكسي',
  'New York City FC': 'نيويورك سيتي',
  'New York Red Bulls': 'نيويورك ريد بولز',
  'New England Revolution': 'نيو إنغلاند ريفولوشن',
  'Vancouver Whitecaps': 'فانكوفر وايتكابس',
  'Seattle Sounders': 'سياتل ساوندرز',
  'Portland Timbers': 'بورتلاند تيمبرز',
  'Columbus Crew': 'كولومبوس كرو',
  'FC Cincinnati': 'سينسيناتي',
  'Atlanta United': 'أتلانتا يونايتد',
  'Orlando City': 'أورلاندو سيتي',
  'Philadelphia Union': 'فيلادلفيا يونيون',
  Flamengo: 'فلامنغو',
  Palmeiras: 'بالميراس',
  Corinthians: 'كورينثيانز',
  'Sao Paulo': 'ساو باولو',
  Santos: 'سانتوس',
  Fluminense: 'فلومينينسي',
  Botafogo: 'بوتافوغو',
  Gremio: 'غريميو',
  Internacional: 'إنترناسيونال',
  'Atletico Mineiro': 'أتلتيكو مينيرو',
  Cruzeiro: 'كروزيرو',
  'Boca Juniors': 'بوكا جونيورز',
  'River Plate': 'ريفر بليت',
  'Racing Club': 'راسينغ كلوب',
  Independiente: 'إنديبندينتي',
  Penarol: 'بينيارول',
  Nacional: 'ناسيونال',
  'Club America': 'كلوب أمريكا',
  'Guadalajara': 'تشيفاس غوادالاخارا',
  Monterrey: 'مونتيري',
  Tigres: 'تيغريس أونال',
  'Cruz Azul': 'كروز أزول',
  // World National Teams (FIFA)
  Argentina: 'الأرجنتين',
  Brazil: 'البرازيل',
  France: 'فرنسا',
  Spain: 'إسبانيا',
  England: 'إنجلترا',
  Germany: 'ألمانيا',
  Portugal: 'البرتغال',
  Netherlands: 'هولندا',
  Italy: 'إيطاليا',
  Belgium: 'بلجيكا',
  Croatia: 'كرواتيا',
  Morocco: 'المغرب',
  Egypt: 'مصر',
  Algeria: 'الجزائر',
  Tunisia: 'تونس',
  'Saudi Arabia': 'السعودية',
  Qatar: 'قطر',
  Jordan: 'الأردن',
  Iraq: 'العراق',
  'United Arab Emirates': 'الإمارات',
  UAE: 'الإمارات',
  Oman: 'عمان',
  Bahrain: 'البحرين',
  Kuwait: 'الكويت',
  Syria: 'سوريا',
  Palestine: 'فلسطين',
  Lebanon: 'لبنان',
  Sudan: 'السودان',
  Libya: 'ليبيا',
  Mauritania: 'موريتانيا',
  Comoros: 'جزر القمر',
  Yemen: 'اليمن',
  Djibouti: 'جيبوتي',
  Somalia: 'الصومال',
  Senegal: 'السنغال',
  Nigeria: 'نيجيريا',
  Cameroon: 'الكاميرون',
  Ghana: 'غانا',
  'Ivory Coast': 'ساحل العاج',
  "Cote d'Ivoire": 'ساحل العاج',
  Mali: 'مالي',
  Guinea: 'غينيا',
  'Burkina Faso': 'بوركينا فاسو',
  'South Africa': 'جنوب أفريقيا',
  'DR Congo': 'الكونغو الديمقراطية',
  Congo: 'الكونغو',
  Angola: 'أنغولا',
  Gabon: 'الغابون',
  Zambia: 'زامبيا',
  Zimbabwe: 'زيمبابوي',
  Kenya: 'كينيا',
  Tanzania: 'تنزانيا',
  Uganda: 'أوغندا',
  'Cape Verde': 'الرأس الأخضر',
  'Equatorial Guinea': 'غينيا الاستوائية',
  Mozambique: 'موزمبيق',
  Namibia: 'ناميبيا',
  Togo: 'توغو',
  Benin: 'بنين',
  Uruguay: 'أوروغواي',
  Colombia: 'كولومبيا',
  Chile: 'تشيلي',
  Peru: 'بيرو',
  Ecuador: 'الإكوادور',
  Paraguay: 'باراغواي',
  Venezuela: 'فنزويلا',
  Bolivia: 'بوليفيا',
  Mexico: 'المكسيك',
  'United States': 'الولايات المتحدة',
  USA: 'الولايات المتحدة',
  Canada: 'كندا',
  'Costa Rica': 'كوستاريكا',
  Panama: 'بنما',
  Jamaica: 'جامايكا',
  Honduras: 'هندوراس',
  Japan: 'اليابان',
  'South Korea': 'كوريا الجنوبية',
  'Korea Republic': 'كوريا الجنوبية',
  Iran: 'إيران',
  'IR Iran': 'إيران',
  Uzbekistan: 'أوزبكستان',
  Australia: 'أستراليا',
  China: 'الصين',
  'China PR': 'الصين',
  Thailand: 'تايلاند',
  Vietnam: 'فيتنام',
  Indonesia: 'إندونيسيا',
  Malaysia: 'ماليزيا',
  India: 'الهند',
  Switzerland: 'سويسرا',
  Denmark: 'الدنمارك',
  Austria: 'النمسا',
  Turkey: 'تركيا',
  Turkiye: 'تركيا',
  Poland: 'بولندا',
  Sweden: 'السويد',
  Norway: 'النرويج',
  Ukraine: 'أوكرانيا',
  Serbia: 'صربيا',
  Czechia: 'التشيك',
  'Czech Republic': 'التشيك',
  Greece: 'اليونان',
  Scotland: 'اسكتلندا',
  Wales: 'ويلز',
  Ireland: 'أيرلندا',
  'Republic of Ireland': 'أيرلندا',
  'Northern Ireland': 'أيرلندا الشمالية',
  Hungary: 'المجر',
  Romania: 'رومانيا',
  Slovakia: 'سلوفاكيا',
  Slovenia: 'سلوفينيا',
  Finland: 'فنلندا',
  Iceland: 'آيسلندا',
  Russia: 'روسيا',
  Georgia: 'جورجيا',
  Albania: 'ألبانيا',
  'Bosnia and Herzegovina': 'البوسنة والهرسك',
  Montenegro: 'الجبل الأسود',
  'North Macedonia': 'مقدونيا الشمالية',
  Bulgaria: 'بلغاريا',
  'New Zealand': 'نيوزيلندا',
};

const FOOTBALL_WORD_AR: Record<string, string> = {
  fc: 'إف سي',
  afc: 'إيه إف سي',
  sc: 'إس سي',
  sv: 'إس في',
  ac: 'إيه سي',
  as: 'إيه إس',
  cf: 'سي إف',
  cd: 'سي دي',
  ud: 'يو دي',
  rc: 'آر سي',
  vv: '',
  united: 'يونايتد',
  utd: 'يونايتد',
  city: 'سيتي',
  town: 'تاون',
  sport: 'سبورت',
  sporting: 'سبورتينغ',
  athletic: 'أتلتيك',
  atletico: 'أتلتيكو',
  atlético: 'أتلتيكو',
  real: 'ريال',
  club: 'نادي',
  olympique: 'أولمبيك',
  rovers: 'روفرز',
  wanderers: 'واندررز',
  albion: 'ألبيون',
  hotspur: 'هوتسبير',
  villa: 'فيلا',
  forest: 'فورست',
  palace: 'بالاس',
  county: 'كاونتي',
  saint: 'سانت',
  st: 'سانت',
  deportivo: 'ديبورتيفو',
  borussia: 'بوروسيا',
  dynamo: 'دينامو',
  lokomotiv: 'لوكوموتيف',
  jong: 'شباب',
  youth: 'شباب',
  women: 'سيدات',
  al: 'ال',
  el: 'ال',
};

function transliterateEnglishWordToArabic(word: string): string {
  const clean = word.trim();
  if (!clean) return '';
  if (/[\u0600-\u06FF]/.test(clean)) return clean;
  const lower = clean.toLowerCase();
  if (lower in FOOTBALL_WORD_AR) return FOOTBALL_WORD_AR[lower];

  let out = '';
  let i = 0;
  while (i < lower.length) {
    const rest = lower.slice(i);
    if (rest.startsWith('tion')) { out += 'شن'; i += 4; continue; }
    if (rest.startsWith('sch')) { out += 'ش'; i += 3; continue; }
    if (rest.startsWith('sh')) { out += 'ش'; i += 2; continue; }
    if (rest.startsWith('ch')) { out += 'تش'; i += 2; continue; }
    if (rest.startsWith('th')) { out += 'ث'; i += 2; continue; }
    if (rest.startsWith('ph')) { out += 'ف'; i += 2; continue; }
    if (rest.startsWith('kh')) { out += 'خ'; i += 2; continue; }
    if (rest.startsWith('gh')) { out += 'غ'; i += 2; continue; }
    if (rest.startsWith('qu')) { out += 'كو'; i += 2; continue; }
    if (rest.startsWith('ck')) { out += 'ك'; i += 2; continue; }
    if (rest.startsWith('oo')) { out += 'و'; i += 2; continue; }
    if (rest.startsWith('ee')) { out += 'ي'; i += 2; continue; }
    if (rest.startsWith('ou') || rest.startsWith('ow')) { out += 'او'; i += 2; continue; }
    if (rest.startsWith('ea') || rest.startsWith('ie')) { out += 'ي'; i += 2; continue; }
    if (rest.startsWith('ai') || rest.startsWith('ay')) { out += 'اي'; i += 2; continue; }

    const ch = lower[i];
    const map: Record<string, string> = {
      a: i === 0 ? 'أ' : 'ا',
      b: 'ب',
      c: lower[i + 1] === 'e' || lower[i + 1] === 'i' || lower[i + 1] === 'y' ? 'س' : 'ك',
      d: 'د',
      e: i === 0 ? 'إي' : i === lower.length - 1 ? '' : 'ي',
      f: 'ف',
      g: lower[i + 1] === 'e' || lower[i + 1] === 'i' ? 'ج' : 'غ',
      h: 'هـ',
      i: i === 0 ? 'إي' : 'ي',
      j: 'ج',
      k: 'ك',
      l: 'ل',
      m: 'م',
      n: 'ن',
      o: 'و',
      p: 'ب',
      q: 'ك',
      r: 'ر',
      s: 'س',
      t: 'ت',
      u: 'و',
      v: 'ف',
      w: 'و',
      x: 'كس',
      y: 'ي',
      z: 'ز',
    };
    out += map[ch] ?? (/[0-9]/.test(ch) ? ch : '');
    i += 1;
  }
  return out.replace(/هـ(?=.)/g, 'ه');
}

function transliterateTextToArabic(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return cleaned;
  if (/[\u0600-\u06FF]/.test(cleaned)) return cleaned;
  return cleaned
    .split(/[\s\-_]+/)
    .map((part) => transliterateEnglishWordToArabic(part))
    .filter(Boolean)
    .join(' ');
}

function normalizeClubLookupKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[łŁ]/g, 'l')
    .replace(/[øØ]/g, 'o')
    .replace(/[ß]/g, 'ss')
    .replace(/[ıİ]/g, 'i')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const CLUB_NAME_AR_NORMALIZED = new Map<string, string>();
for (const [en, ar] of Object.entries(CLUB_NAME_AR)) {
  const nk = normalizeClubLookupKey(en);
  if (nk && !CLUB_NAME_AR_NORMALIZED.has(nk)) {
    CLUB_NAME_AR_NORMALIZED.set(nk, ar);
  }
}

function lookupKnownClubAr(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return null;
  if (/[\u0600-\u06FF]/.test(trimmed)) return trimmed;
  if (CLUB_NAME_AR[trimmed]) return CLUB_NAME_AR[trimmed];
  const normalized = trimmed.replace(/\s+/g, ' ');
  if (CLUB_NAME_AR[normalized]) return CLUB_NAME_AR[normalized];

  const nk = normalizeClubLookupKey(normalized);
  if (CLUB_NAME_AR_NORMALIZED.has(nk)) return CLUB_NAME_AR_NORMALIZED.get(nk)!;

  // Youth / Reserve team variants: e.g. "Morocco U-20" -> "منتخب المغرب تحت 20"
  const youthMatch = normalized.match(/^(.+?)\s+(?:U-?|Under-?)(\d{2})(?:\s|$)/i);
  if (youthMatch) {
    const baseKey = normalizeClubLookupKey(youthMatch[1]);
    const baseAr = CLUB_NAME_AR_NORMALIZED.get(baseKey);
    if (baseAr) return `${baseAr} تحت ${youthMatch[2]}`;
  }
  const olympicMatch = normalized.match(/^(.+?)\s+Olympic$/i);
  if (olympicMatch) {
    const baseAr = CLUB_NAME_AR_NORMALIZED.get(normalizeClubLookupKey(olympicMatch[1]));
    if (baseAr) return `${baseAr} الأولمبي`;
  }
  const bMatch = normalized.match(/^(.+?)\s+(B|II)$/i);
  if (bMatch) {
    const baseAr = CLUB_NAME_AR_NORMALIZED.get(normalizeClubLookupKey(bMatch[1]));
    if (baseAr) return `${baseAr} ${bMatch[2].toUpperCase() === 'II' ? '2' : 'ب'}`;
  }
  return null;
}

function translateClubName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'فريق';
  return lookupKnownClubAr(trimmed) || transliterateTextToArabic(trimmed.replace(/\s+/g, ' '));
}

const arabicNameCache = new Map<string, { at: number; ar: string | null }>();
const ARABIC_NAME_HIT_TTL = 7 * 24 * 60 * 60 * 1000;
const ARABIC_NAME_MISS_TTL = 30 * 60 * 1000;

function cleanArabicWikiTitle(rawTitle: string, kind: 'team' | 'player'): string {
  let t = rawTitle
    .replace(/\s*\([^)]*(?:كرة|نادي|لاعب|رياض|موسم|فريق|فرنسا|إسبانيا|إنجلترا|ألمانيا|إيطاليا|مصر|السودان|المغرب|الجزائر|تونس|توضيح|اسم)[^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (kind === 'team') {
    if (/^منتخب\s+.+\s+لكرة\s+القدم$/i.test(t)) {
      t = t.replace(/\s+لكرة\s+القدم$/i, '').trim();
    } else if (/^منتخب\s+.+\s+تحت\s+\d+\s+سنة\s+لكرة\s+القدم$/i.test(t)) {
      t = t.replace(/\s+سنة\s+لكرة\s+القدم$/i, '').trim();
    } else {
      t = t.replace(/^نادي\s+/i, '').replace(/\s+لكرة\s+القدم$/i, '').trim();
    }
  }
  return t || rawTitle.trim();
}

/**
 * Resolves 100% real official Arabic names for clubs, national teams & players
 * via a single batched Wikipedia langlinks (lllang=ar) API call (up to 40 titles per request).
 */
async function resolveArabicNamesBatch(
  rawNames: string[],
  kind: 'team' | 'player'
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const unique = Array.from(
    new Set(rawNames.map((n) => (n || '').replace(/\s+/g, ' ').trim()).filter((n) => n.length >= 2 && !/[\u0600-\u06FF]/.test(n)))
  );
  const toFetch: string[] = [];

  for (const name of unique) {
    if (kind === 'team') {
      const known = lookupKnownClubAr(name);
      if (known) {
        out.set(name.toLowerCase(), known);
        continue;
      }
    }
    const ck = `${kind}:${name.toLowerCase()}`;
    const cached = arabicNameCache.get(ck);
    if (cached && Date.now() - cached.at < (cached.ar ? ARABIC_NAME_HIT_TTL : ARABIC_NAME_MISS_TTL)) {
      if (cached.ar) out.set(name.toLowerCase(), cached.ar);
    } else {
      toFetch.push(name);
    }
  }

  for (let i = 0; i < toFetch.length; i += 40) {
    const chunk = toFetch.slice(i, i + 40);
    const missed: string[] = [];
    try {
      const u =
        `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1` +
        `&prop=langlinks&lllang=ar&lllimit=500&titles=${encodeURIComponent(chunk.join('|'))}`;
      const r = await fetch(u, {
        signal: AbortSignal.timeout(5000),
        headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0 (https://themat.app)' },
      });
      if (!r.ok) {
        missed.push(...chunk);
      } else {
        const d = (await r.json()) as {
          query?: {
            normalized?: Array<{ from: string; to: string }>;
            redirects?: Array<{ from: string; to: string }>;
            pages?: Array<{ title?: string; missing?: boolean; langlinks?: Array<{ title?: string }> }>;
          };
        };
        const normMap = new Map<string, string>();
        for (const n of d?.query?.normalized || []) normMap.set(n.from, n.to);
        const redirMap = new Map<string, string>();
        for (const rd of d?.query?.redirects || []) redirMap.set(rd.from, rd.to);
        const pageMap = new Map<string, string>();
        for (const pg of d?.query?.pages || []) {
          const arTitle = pg.langlinks?.[0]?.title;
          if (
            pg.title &&
            !pg.missing &&
            arTitle &&
            /[\u0600-\u06FF]/.test(arTitle) &&
            !/\((?:توضيح|اسم)\)/.test(arTitle)
          ) {
            pageMap.set(pg.title, cleanArabicWikiTitle(arTitle, kind));
          }
        }
        for (const orig of chunk) {
          let cur = normMap.get(orig) || orig;
          for (let s = 0; s < 3 && redirMap.has(cur); s++) cur = redirMap.get(cur)!;
          const ar = pageMap.get(cur);
          if (ar) {
            arabicNameCache.set(`${kind}:${orig.toLowerCase()}`, { at: Date.now(), ar });
            out.set(orig.toLowerCase(), ar);
          } else {
            missed.push(orig);
          }
        }
      }
    } catch {
      missed.push(...chunk);
    }

    // For teams not found by exact title (e.g. "Aviron Bayonnais" -> "Aviron Bayonnais FC"), do a lightweight search (max 6)
    if (kind === 'team' && missed.length > 0) {
      const searchSlice = missed.slice(0, 6);
      await Promise.all(
        searchSlice.map(async (orig) => {
          try {
            const su =
              `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2` +
              `&generator=search&gsrlimit=2&gsrsearch=${encodeURIComponent(`${orig} football`)}` +
              `&prop=langlinks&lllang=ar&lllimit=10`;
            const sr = await fetch(su, {
              signal: AbortSignal.timeout(4000),
              headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0 (https://themat.app)' },
            });
            if (sr.ok) {
              const sd = (await sr.json()) as {
                query?: { pages?: Array<{ index?: number; title?: string; langlinks?: Array<{ title?: string }> }> };
              };
              const best = (sd?.query?.pages || [])
                .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
                .find((p) => p.langlinks?.[0]?.title && /[\u0600-\u06FF]/.test(p.langlinks[0].title));
              if (best?.langlinks?.[0]?.title) {
                const ar = cleanArabicWikiTitle(best.langlinks[0].title, 'team');
                arabicNameCache.set(`team:${orig.toLowerCase()}`, { at: Date.now(), ar });
                out.set(orig.toLowerCase(), ar);
                return;
              }
            }
            arabicNameCache.set(`team:${orig.toLowerCase()}`, { at: Date.now(), ar: null });
          } catch {
            // do not poison cache on transient error
          }
        })
      );
    }
  }

  return out;
}

const LEAGUE_KEYWORDS_AR: Array<[RegExp, string]> = [
  [/english-premier-league|eng\.1/i, 'الدوري الإنجليزي الممتاز'],
  [/efl-championship|english-league-championship|eng\.2/i, 'دوري البطولة الإنجليزية'],
  [/fa-cup|eng\.fa/i, 'كأس الاتحاد الإنجليزي'],
  [/carabao|efl-cup|eng\.league_cup/i, 'كأس الرابطة الإنجليزية'],
  [/laliga|spanish-primera|esp\.1/i, 'الدوري الإسباني'],
  [/copa-del-rey|esp\.copa/i, 'كأس ملك إسبانيا'],
  [/italian-serie-a|serie-a|ita\.1/i, 'الدوري الإيطالي'],
  [/coppa-italia|ita\.coppa/i, 'كأس إيطاليا'],
  [/german-bundesliga|bundesliga|ger\.1/i, 'الدوري الألماني'],
  [/dfb-pokal|ger\.dfb/i, 'كأس ألمانيا'],
  [/french-ligue-1|ligue-1|fra\.1/i, 'الدوري الفرنسي'],
  [/uefa-champions-league|uefa\.champions/i, 'دوري أبطال أوروبا'],
  [/uefa-europa-conference|europa\.conf/i, 'دوري المؤتمر الأوروبي'],
  [/uefa-europa-league|uefa\.europa/i, 'الدوري الأوروبي'],
  [/dutch-eredivisie|eredivisie|ned\.1/i, 'الدوري الهولندي الممتاز'],
  [/keuken-kampioen|dutch.*divisie|ned\.2/i, 'دوري الدرجة الأولى الهولندي'],
  [/saudi.*pro|ksa\.1/i, 'دوري روشن السعودي'],
  [/egypt.*premier|egy\.1/i, 'الدوري المصري الممتاز'],
  [/portuguese.*liga|primeira-liga|por\.1/i, 'الدوري البرتغالي الممتاز'],
  [/turkish.*super|super-lig|tur\.1/i, 'الدوري التركي الممتاز'],
  [/afc-champions|afc\.champions/i, 'دوري أبطال آسيا'],
  [/caf-champions|caf\.champions/i, 'دوري أبطال أفريقيا'],
  [/africa-cup|afcon|caf\.nations/i, 'كأس أمم أفريقيا'],
  [/copa-libertadores|libertadores/i, 'كوبا ليبرتادوريس'],
  [/mls|major-league-soccer|usa\.1/i, 'الدوري الأمريكي'],
  [/eng\.3/i, 'الدوري الإنجليزي الدرجة الأولى'],
  [/eng\.4/i, 'الدوري الإنجليزي الدرجة الثانية'],
  [/ita\.super_cup/i, 'كأس السوبر الإيطالي'],
  [/ger\.super_cup/i, 'كأس السوبر الألماني'],
  [/fra\.super_cup/i, 'كأس السوبر الفرنسي'],
  [/ned\.supercup/i, 'كأس السوبر الهولندي'],
  [/por\.taca\.portugal/i, 'كأس البرتغال'],
  [/swe\.1/i, 'الدوري السويدي'],
  [/den\.1/i, 'الدوري الدنماركي'],
  [/nor\.1/i, 'الدوري النرويجي'],
  [/chn\.1/i, 'الدوري الصيني'],
  [/ind\.1/i, 'الدوري الهندي'],
  [/rsa\.1/i, 'الدوري الجنوب أفريقي'],
  [/col\.1/i, 'الدوري الكولومبي'],
  [/chi\.1/i, 'الدوري التشيلي'],
  [/per\.1/i, 'الدوري البيروفي'],
  [/uru\.1/i, 'الدوري الأوروغوياني'],
  [/concacaf\.leagues\.cup/i, 'كأس الدوريات'],
  [/usa\.open/i, 'كأس الولايات المتحدة المفتوحة'],
  [/world-cup|fifa\.world/i, 'كأس العالم'],
  [/friendl/i, 'مباريات ودية دولية'],
];

function translateLeagueName(rawName: string, seasonSlug?: string, fallbackAr = 'بطولة كروية'): string {
  const hay = `${seasonSlug || ''} ${rawName || ''}`;
  for (const [re, arName] of LEAGUE_KEYWORDS_AR) {
    if (re.test(hay)) return arName;
  }
  if (rawName && rawName.trim()) {
    return transliterateTextToArabic(rawName.trim());
  }
  return fallbackAr;
}

const LEAGUE_BROADCASTERS_AR: Array<[RegExp, string[]]> = [
  [/^(ksa\.1|ksa\.kings\.cup)/i, ['SSC Sports 1', 'شاهد VIP', 'ثمانية']],
  [/^(eng\.1|eng\.2|eng\.3|eng\.4|eng\.fa|eng\.league_cup|eng\.charity)/i, ['beIN SPORTS 1', 'beIN SPORTS 4K', 'TOD']],
  [/^(esp\.1|esp\.2|esp\.copa_del_rey|esp\.super_cup)/i, ['beIN SPORTS 3', 'beIN SPORTS 1', 'TOD']],
  [/^(ita\.1|ita\.2|ita\.coppa_italia|ita\.super_cup)/i, ['AD Sports Premium 1', 'STARZPLAY']],
  [/^(ger\.1|ger\.2|ger\.dfb_pokal|ger\.super_cup)/i, ['beIN SPORTS 5', 'TOD']],
  [/^(fra\.1|fra\.2|fra\.coupe_de_france|fra\.super_cup)/i, ['beIN SPORTS 4', 'TOD']],
  [/^(uefa\.champions|uefa\.europa|uefa\.europa\.conf|uefa\.super_cup)/i, ['beIN SPORTS 1', 'beIN SPORTS 2', 'TOD 4K']],
  [/^(afc\.champions|afc\.cup|afc\.asian\.cup)/i, ['SSC 1', 'beIN SPORTS AFC', 'الكأس 1']],
  [/^(caf\.champions|caf\.confed|caf\.nations|caf\.championship)/i, ['beIN SPORTS 6', 'القناة الرياضية']],
  [/^(ned\.1|ned\.2|ned\.cup|ned\.supercup|por\.1|por\.taca\.portugal|tur\.1)/i, ['SSC Extra 1', 'شاهد VIP']],
  [/^(fifa\.world|uefa\.euro|conmebol\.america|uefa\.nations|fifa\.cwc)/i, ['beIN SPORTS MAX 1', 'beIN 4K']],
  [/^(usa\.1|mex\.1|arg\.1|bra\.1|conmebol\.libertadores)/i, ['SSC Extra 2', 'شاهد VIP']],
];

function getLeagueBroadcasters(slug: string, rawBroadcasts: string[]): string[] {
  const matched: string[] = [];
  for (const [re, chs] of LEAGUE_BROADCASTERS_AR) {
    if (re.test(slug)) {
      matched.push(...chs);
      break;
    }
  }
  const combined = [...matched, ...rawBroadcasts].filter((n) => Boolean(n && n.trim()));
  if (combined.length === 0) return ['القناة الرياضية المباشرة'];
  return Array.from(new Set(combined)).slice(0, 4);
}

function getCompetitionMetaAr(slug: string, rawLeagueName: string, weekText?: string): {
  leagueLogo: string | null;
  competitionTypeAr: string;
  roundAr: string;
} {
  const cat = CHAMPIONSHIPS_CATALOG.find((c) => c.slug === slug);
  const s = `${slug} ${rawLeagueName}`.toLowerCase();

  let competitionTypeAr = 'بطولة دوري';
  if (cat?.category === 'nations' || /world|euro|nations|america|afcon|asian\.cup|friendly|olympics/i.test(s)) {
    competitionTypeAr = 'بطولة منتخبات';
  } else if (cat?.category === 'youth' || /u20|u17|u21|u19/i.test(s)) {
    competitionTypeAr = 'بطولة فئات سنية';
  } else if (/champions|europa|conf|libertadores|sudamericana|cwc|intercontinental|super_cup|supercup/i.test(s)) {
    competitionTypeAr = 'بطولة قارية · أندية';
  } else if (/cup|copa|coppa|pokal|coupe|fa|taca|charity/i.test(s)) {
    competitionTypeAr = 'بطولة كأس';
  } else {
    competitionTypeAr = 'بطولة دوري';
  }

  let roundAr = '';
  if (weekText && weekText.trim()) {
    const w = weekText.trim();
    const wkNum = w.match(/(?:week|matchday|round|jornada)\s*(\d+)/i);
    if (wkNum) roundAr = `الجولة ${wkNum[1]}`;
    else if (/final/i.test(w) && !/semi|quarter/i.test(w)) roundAr = 'النهائي';
    else if (/semi/i.test(w)) roundAr = 'نصف النهائي';
    else if (/quarter/i.test(w)) roundAr = 'ربع النهائي';
    else if (/group/i.test(w)) roundAr = 'دور المجموعات';
    else roundAr = transliterateTextToArabic(w);
  }

  return {
    leagueLogo: cat?.logoUrl || null,
    competitionTypeAr,
    roundAr,
  };
}

type CachedFootballPayload = {
  ok: boolean;
  updatedAt: number;
  date?: string;
  lite?: boolean;
  stale?: boolean;
  matches: ServerFootballMatch[];
  leagues: { id: string; nameAr: string; count: number; logo?: string | null }[];
};

const cachedFootballByKey = new Map<string, { at: number; payload: CachedFootballPayload }>();

function rewriteM3u8Playlist(playlistText: string, baseUrl: string): string {
  const lines = playlistText.split(/\r?\n/);
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/gi, (_m, uri) => {
          const resolved = resolveSafeHttpUrl(uri, baseUrl);
          if (!resolved) return `URI="${uri}"`;
          return `URI="/api/media-proxy?url=${encodeURIComponent(resolved)}"`;
        });
      }
      const resolved = resolveSafeHttpUrl(trimmed, baseUrl);
      if (!resolved) return line;
      return `/api/media-proxy?url=${encodeURIComponent(resolved)}`;
    })
    .join('\n');
}

async function fetchEspnLeague(
  slug: string,
  nameAr: string,
  dateStr?: string,
  timeoutMs = 6500
): Promise<ServerFootballMatch[]> {
  try {
    const query = dateStr && /^\d{8}$/.test(dateStr) ? `?dates=${dateStr}` : '';
    const endpoint = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard${query}`;
    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      leagues?: Array<{ name?: string; abbreviation?: string; slug?: string; logos?: Array<{ href?: string }> }>;
      events?: Array<{
        id?: string;
        date?: string;
        season?: { year?: number; slug?: string };
        week?: { number?: number; text?: string };
        competitions?: Array<{
          venue?: { fullName?: string };
          broadcasts?: Array<{ names?: string[] }>;
          type?: { abbreviation?: string; text?: string };
          status?: {
            displayClock?: string;
            type?: { state?: string; shortDetail?: string; completed?: boolean };
          };
          details?: Array<{
            scoringPlay?: boolean;
            clock?: { displayValue?: string };
            team?: { id?: string };
            athletesInvolved?: Array<{ shortName?: string; displayName?: string }>;
          }>;
          competitors?: Array<{
            homeAway?: string;
            score?: string;
            team?: {
              id?: string;
              displayName?: string;
              shortDisplayName?: string;
              abbreviation?: string;
              logo?: string;
            };
          }>;
        }>;
      }>;
    };

    const events = Array.isArray(data?.events) ? data.events : [];
    const out: ServerFootballMatch[] = [];

    for (const ev of events) {
      const comp = ev.competitions?.[0];
      if (!comp || !Array.isArray(comp.competitors) || comp.competitors.length < 2) continue;
      const home = comp.competitors.find((c) => c.homeAway === 'home') ?? comp.competitors[0];
      const away = comp.competitors.find((c) => c.homeAway === 'away') ?? comp.competitors[1];
      if (!home?.team || !away?.team) continue;

      const rawState = (comp.status?.type?.state || 'pre').toLowerCase();
      const statusState: 'in' | 'pre' | 'post' =
        rawState === 'in' ? 'in' : rawState === 'post' || comp.status?.type?.completed ? 'post' : 'pre';

      const clock = comp.status?.displayClock || comp.status?.type?.shortDetail || '';
      const statusTextAr =
        statusState === 'in'
          ? `مباشر ${clock}`.trim()
          : statusState === 'post'
            ? 'انتهت'
            : 'قادمة';

      const homeTeamId = home.team.id;
      const awayTeamId = away.team.id;
      const scorersHome: string[] = [];
      const scorersAway: string[] = [];
      for (const det of comp.details || []) {
        if (!det.scoringPlay) continue;
        const playerRaw = det.athletesInvolved?.[0]?.shortName || det.athletesInvolved?.[0]?.displayName;
        const player = playerRaw ? transliterateTextToArabic(playerRaw) : '';
        const minute = det.clock?.displayValue || '';
        const text = [player, minute].filter(Boolean).join(' ');
        if (!text) continue;
        if (det.team?.id && det.team.id === homeTeamId) scorersHome.push(text);
        else if (det.team?.id && det.team.id === awayTeamId) scorersAway.push(text);
      }

      const rawBroadcasts = (comp.broadcasts || [])
        .flatMap((b) => b.names || [])
        .filter((n): n is string => Boolean(n && n.trim()));

      const seasonSlug = ev.season?.slug || '';
      const leagueRawName = data.leagues?.[0]?.name || '';
      if (isWomensCompetition(slug, seasonSlug) || isWomensCompetition(leagueRawName, ev.season?.slug)) {
        continue;
      }
      if (isWomensCompetition(home.team.displayName, away.team.displayName)) {
        continue;
      }
      const resolvedLeagueNameAr =
        slug === 'all'
          ? translateLeagueName(leagueRawName, seasonSlug, nameAr)
          : nameAr;
      const resolvedLeagueId = slug === 'all' && seasonSlug ? seasonSlug : slug;
      const meta = getCompetitionMetaAr(
        resolvedLeagueId,
        leagueRawName,
        ev.week?.text || comp.type?.text
      );
      const espnLeagueLogo = data.leagues?.[0]?.logos?.[0]?.href || null;

      out.push({
        id: String(ev.id || `${slug}_${home.team.id}_${away.team.id}`),
        leagueId: resolvedLeagueId,
        leagueNameAr: resolvedLeagueNameAr,
        leagueLogo: meta.leagueLogo || espnLeagueLogo,
        competitionTypeAr: meta.competitionTypeAr,
        roundAr: meta.roundAr,
        homeName: translateClubName(home.team.displayName || home.team.shortDisplayName || 'فريق أ'),
        homeNameEn: home.team.displayName || home.team.shortDisplayName || null,
        homeShort: home.team.abbreviation || home.team.shortDisplayName || '',
        homeLogo:
          home.team.logo && /^https?:\/\//i.test(home.team.logo) && !home.team.logo.includes('default-team-logo')
            ? home.team.logo.replace(/^http:\/\//i, 'https://')
            : null,
        homeScore: statusState === 'pre' ? '-' : String(home.score ?? '0'),
        awayName: translateClubName(away.team.displayName || away.team.shortDisplayName || 'فريق ب'),
        awayNameEn: away.team.displayName || away.team.shortDisplayName || null,
        awayShort: away.team.abbreviation || away.team.shortDisplayName || '',
        awayLogo:
          away.team.logo && /^https?:\/\//i.test(away.team.logo) && !away.team.logo.includes('default-team-logo')
            ? away.team.logo.replace(/^http:\/\//i, 'https://')
            : null,
        awayScore: statusState === 'pre' ? '-' : String(away.score ?? '0'),
        statusState,
        statusTextAr,
        clock,
        kickoffIso: ev.date || new Date().toISOString(),
        venue: comp.venue?.fullName ? transliterateTextToArabic(comp.venue.fullName) : '',
        broadcasts: getLeagueBroadcasters(resolvedLeagueId, rawBroadcasts),
        scorersHome: scorersHome.slice(0, 5),
        scorersAway: scorersAway.slice(0, 5),
      });
    }

    return out;
  } catch {
    return [];
  }
}

function translateCommentaryToArabic(raw: string): string {
  const txt = raw.trim();
  if (!txt) return '';
  if (/[\u0600-\u06FF]/.test(txt)) return txt;

  const exactRules: Array<[RegExp, string]> = [
    [/^Lineups are announced and players are warming up\.?$/i, 'تم إعلان التشكيلات الرسمية واللاعبون يجرون عمليات الإحماء.'],
    [/^First Half begins\.?$/i, 'انطلاق صافرة بداية الشوط الأول!'],
    [/^Second Half begins/i, 'بداية الشوط الثاني من المباراة.'],
    [/^First Half ends/i, 'نهاية الشوط الأول.'],
    [/^Second Half ends/i, 'نهاية الشوط الثاني والمباراة.'],
    [/^Match ends/i, 'انتهت المباراة رسمياً!'],
    [/^Extra time/i, 'بداية الوقت الإضافي.'],
    [/^Penalty Shootout begins/i, 'بدء ركلات الترجيح الحاسمة!'],
  ];
  for (const [re, ar] of exactRules) {
    if (re.test(txt)) return ar;
  }

  let s = txt;
  // Translate structural football commentary expressions cleanly
  s = s
    .replace(/\bGoal!/gi, 'هدف!')
    .replace(/\bOwn Goal by\b/gi, 'هدف بالخطأ في مرماه من')
    .replace(/\bPenalty - Scored\b/gi, 'ركلة جزاء مسجلة')
    .replace(/\bconverts the penalty\b/gi, 'يسجل ركلة الجزاء بنجاح')
    .replace(/\bPenalty saved\b/gi, 'تصدى الحارس لركلة الجزاء')
    .replace(/\bPenalty missed\b/gi, 'إهدار ركلة جزاء')
    .replace(/\bAttempt missed\.?/gi, 'تسديدة ضائعة:')
    .replace(/\bAttempt saved\.?/gi, 'تصدي رائع من الحارس:')
    .replace(/\bAttempt blocked\.?/gi, 'تسديدة تصدى لها الدفاع:')
    .replace(/\bCorner,\s*/gi, 'ركلة ركنية لصالح ')
    .replace(/\bConceded by\b/gi, 'تسبب فيها')
    .replace(/\bFoul by\b/gi, 'خطأ من اللاعب')
    .replace(/\bwins a free kick in the attacking half\.?/gi, 'يحصل على ركلة حرة في نصف الملعب الهجومي.')
    .replace(/\bwins a free kick in the defensive half\.?/gi, 'يحصل على ركلة حرة في المنطقة الدفاعية.')
    .replace(/\bwins a free kick on the left wing\.?/gi, 'يحصل على ركلة حرة على الجناح الأيسر.')
    .replace(/\bwins a free kick on the right wing\.?/gi, 'يحصل على ركلة حرة على الجناح الأيمن.')
    .replace(/\bis shown the yellow card\b/gi, 'يتلقى البطاقة الصفراء')
    .replace(/\bis shown the red card\b/gi, 'يتلقى البطاقة الحمراء ويُطرد')
    .replace(/\bfor a bad foul\.?/gi, 'بسبب تدخل قوي.')
    .replace(/\bfor handball\.?/gi, 'بسبب لمسة يد.')
    .replace(/\bfor unsporting behaviour\.?/gi, 'لسلوك غير رياضي.')
    .replace(/\bSubstitution,\s*/gi, 'تبديل لـ ')
    .replace(/\breplaces\b/gi, 'يدخل بدلاً من')
    .replace(/\bbecause of an injury\.?/gi, 'بسبب الإصابة.')
    .replace(/\bOffside,\s*/gi, 'تسلل على ')
    .replace(/\btries a through ball,\s*but\b/gi, 'يمرر كرة بينية لكن')
    .replace(/\bis caught offside\.?/gi, 'يقع في مصيدة التسلل.')
    .replace(/\bDelay in match\b/gi, 'توقف اللعب مؤقتاً')
    .replace(/\bDelay over\.\s*They are ready to continue\.?/gi, 'استئناف اللعب من جديد.')
    .replace(/\bright footed shot\b/gi, 'تسديدة بالقدم اليمنى')
    .replace(/\bleft footed shot\b/gi, 'تسديدة بالقدم اليسرى')
    .replace(/\bheader\b/gi, 'ضربة رأسية')
    .replace(/\bfrom the centre of the box\b/gi, 'من وسط منطقة الجزاء')
    .replace(/\bfrom the left side of the box\b/gi, 'من الجهة اليسرى لمنطقة الجزاء')
    .replace(/\bfrom the right side of the box\b/gi, 'من الجهة اليمنى لمنطقة الجزاء')
    .replace(/\bfrom outside the box\b/gi, 'من خارج منطقة الجزاء')
    .replace(/\bfrom a direct free kick\b/gi, 'من ركلة حرة مباشرة')
    .replace(/\bto the bottom left corner\b/gi, 'في الزاوية اليسرى السفلية')
    .replace(/\bto the bottom right corner\b/gi, 'في الزاوية اليمنى السفلية')
    .replace(/\bto the top left corner\b/gi, 'في الزاوية اليسرى العليا')
    .replace(/\bto the top right corner\b/gi, 'في الزاوية اليمنى العليا')
    .replace(/\bto the centre of the goal\b/gi, 'في منتصف المرمى')
    .replace(/\bis high and wide to the left\b/gi, 'تعلو العارضة وتمر بجوار القائم الأيسر')
    .replace(/\bis high and wide to the right\b/gi, 'تعلو العارضة وتمر بجوار القائم الأيمن')
    .replace(/\bis too high\b/gi, 'تعلو العارضة')
    .replace(/\bhits the bar\b/gi, 'ترتطم بالعارضة!')
    .replace(/\bhits the left post\b/gi, 'ترتطم بالقائم الأيسر!')
    .replace(/\bhits the right post\b/gi, 'ترتطم بالقائم الأيمن!')
    .replace(/\bAssisted by\b/gi, 'بصناعة')
    .replace(/\bwith a cross\b/gi, 'بعرضية متقنة')
    .replace(/\bwith a through ball\b/gi, 'بتمريرة بينية')
    .replace(/\bfollowing a corner\b/gi, 'عقب ركلة ركنية')
    .replace(/\bfollowing a set piece situation\b/gi, 'عقب كرة ثابتة')
    .replace(/\bfollowing a fast break\b/gi, 'من هجمة مرتدة سريعة')
    .replace(/\bHand ball by\b/gi, 'لمسة يد على')
    .replace(/\bVAR Decision:/gi, 'قرار تقنية الفيديو (VAR):')
    .replace(/\bGoal Confirmed\b/gi, 'تم احتساب الهدف')
    .replace(/\bNo Goal\b/gi, 'إلغاء الهدف');

  // Translate remaining Latin tokens (team/player names) segment by segment
  s = s.replace(/[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9\s.'-]{1,40}/g, (latinMatch) => {
    const clean = latinMatch.trim();
    if (!clean) return latinMatch;
    if (CLUB_NAME_AR[clean]) return ` ${CLUB_NAME_AR[clean]} `;
    return ` ${transliterateTextToArabic(clean)} `;
  });

  return s.replace(/\s+/g, ' ').trim();
}

function translateStandingNoteAr(desc?: string, color?: string): { labelAr: string; zone: 'ucl' | 'uel' | 'conf' | 'rel' | 'adv' | 'none' } {
  const d = (desc || '').toLowerCase();
  if (!d) return { labelAr: '', zone: 'none' };
  if (d.includes('champions league')) return { labelAr: 'تأهل دوري أبطال أوروبا', zone: 'ucl' };
  if (d.includes('europa league')) return { labelAr: 'تأهل الدوري الأوروبي', zone: 'uel' };
  if (d.includes('conference')) return { labelAr: 'تأهل دوري المؤتمر', zone: 'conf' };
  if (d.includes('relegation')) return { labelAr: 'هبوط', zone: 'rel' };
  if (d.includes('knockout') || d.includes('round of') || d.includes('qualif') || d.includes('promot')) {
    return { labelAr: 'تأهل للدور القادم', zone: 'ucl' };
  }
  if (d.includes('playoff')) return { labelAr: 'ملحق الصعود / الهبوط', zone: 'uel' };
  if (color && color.toLowerCase().includes('f0')) return { labelAr: 'هبوط', zone: 'rel' };
  return { labelAr: transliterateTextToArabic(desc || ''), zone: 'adv' };
}

function translateGroupNameAr(raw: string): string {
  const s = raw.trim();
  if (!s) return 'الترتيب العام';
  if (/league phase/i.test(s)) return 'مرحلة الدوري';
  if (/east region/i.test(s)) return 'مجموعة الشرق';
  if (/west region/i.test(s)) return 'مجموعة الغرب';
  const grpMatch = s.match(/group\s+([a-z0-9]+)/i);
  if (grpMatch) return `المجموعة ${grpMatch[1].toUpperCase()}`;
  return translateLeagueName(s, s, s);
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '5mb' }));

  app.get('/api/football-matches', async (req, res) => {
    const dateRaw = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const dateStr = /^\d{8}$/.test(dateRaw) ? dateRaw : '';
    const isLite = req.query.lite === '1' || req.query.lite === 'true';

    const cacheKey = `${dateStr || 'default'}_${isLite ? 'lite' : 'full'}`;
    const now = Date.now();
    const cachedEntry = cachedFootballByKey.get(cacheKey);
    const cacheMaxAge = isLite ? 90_000 : 45_000;
    if (cachedEntry && now - cachedEntry.at < cacheMaxAge) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
      res.json(cachedEntry.payload);
      return;
    }

    try {
      const targetLeagues = isLite
        ? ESPN_LEAGUES.filter((l) => LITE_LEAGUE_SLUGS.has(l.slug))
        : ESPN_LEAGUES;

      const settled = await Promise.allSettled(
        targetLeagues.map((l) => fetchEspnLeague(l.slug, l.nameAr, dateStr, isLite ? 4500 : 6500))
      );

      const map = new Map<string, ServerFootballMatch>();
      for (const item of settled) {
        if (item.status !== 'fulfilled') continue;
        for (const m of item.value) {
          if (!map.has(m.id)) {
            map.set(m.id, m);
          }
        }
      }

      const rank = { in: 0, pre: 1, post: 2 } as const;
      const matchesRaw = Array.from(map.values())
        .map((m) =>
          isLite
            ? {
                ...m,
                homeLogo: null,
                awayLogo: null,
                leagueLogo: null,
                venue: '',
                broadcasts: m.broadcasts.slice(0, 1),
              }
            : m
        )
        .sort((a, b) => {
          if (rank[a.statusState] !== rank[b.statusState]) {
            return rank[a.statusState] - rank[b.statusState];
          }
          const ta = Date.parse(a.kickoffIso) || 0;
          const tb = Date.parse(b.kickoffIso) || 0;
          return a.statusState === 'post' ? tb - ta : ta - tb;
        });

      // Automatically fill missing real club crests AND resolve 100% real official Arabic team names on full loads
      let matches = matchesRaw;
      if (!isLite) {
        const missingLogoNames = new Set<string>();
        const unknownArNames = new Set<string>();
        for (const m of matchesRaw) {
          if (!m.homeLogo && m.homeNameEn) missingLogoNames.add(m.homeNameEn);
          if (!m.awayLogo && m.awayNameEn) missingLogoNames.add(m.awayNameEn);
          if (m.homeNameEn && !lookupKnownClubAr(m.homeNameEn)) unknownArNames.add(m.homeNameEn);
          if (m.awayNameEn && !lookupKnownClubAr(m.awayNameEn)) unknownArNames.add(m.awayNameEn);
        }
        const [resolvedLogos, resolvedArNames] = await Promise.all([
          missingLogoNames.size > 0
            ? resolveTeamLogosBatch(Array.from(missingLogoNames).slice(0, 20))
            : Promise.resolve(new Map<string, string>()),
          unknownArNames.size > 0
            ? resolveArabicNamesBatch(Array.from(unknownArNames).slice(0, 40), 'team')
            : Promise.resolve(new Map<string, string>()),
        ]);
        matches = matchesRaw.map((m) => ({
          ...m,
          homeName: (m.homeNameEn && resolvedArNames.get(m.homeNameEn.toLowerCase())) || m.homeName,
          awayName: (m.awayNameEn && resolvedArNames.get(m.awayNameEn.toLowerCase())) || m.awayName,
          homeLogo: m.homeLogo || (m.homeNameEn ? resolvedLogos.get(m.homeNameEn.toLowerCase()) || null : null),
          awayLogo: m.awayLogo || (m.awayNameEn ? resolvedLogos.get(m.awayNameEn.toLowerCase()) || null : null),
        }));
      }

      const leagueCount = new Map<string, { id: string; nameAr: string; count: number; logo?: string | null }>();
      for (const m of matches) {
        const cur = leagueCount.get(m.leagueId);
        if (cur) cur.count += 1;
        else {
          leagueCount.set(m.leagueId, {
            id: m.leagueId,
            nameAr: m.leagueNameAr,
            count: 1,
            logo: m.leagueLogo || CHAMPIONSHIPS_CATALOG.find((c) => c.slug === m.leagueId)?.logoUrl || null,
          });
        }
      }

      const payload: CachedFootballPayload = {
        ok: true,
        updatedAt: now,
        date: dateStr || undefined,
        lite: isLite,
        matches,
        leagues: Array.from(leagueCount.values()),
      };

      if (matches.length > 0 || !cachedEntry) {
        cachedFootballByKey.set(cacheKey, { at: now, payload });
      } else if (cachedEntry) {
        res.json({ ...cachedEntry.payload, stale: true });
        return;
      }

      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=300');
      res.json(payload);
    } catch {
      if (cachedEntry) {
        res.json({ ...cachedEntry.payload, stale: true });
        return;
      }
      res.status(502).json({
        ok: false,
        updatedAt: now,
        matches: [],
        leagues: [],
      });
    }
  });

  type MatchHighlightClip = {
    id: string;
    titleAr: string;
    clipKind: 'goal' | 'summary' | 'highlight';
    durationSec: number;
    thumbnail: string | null;
    videoUrl: string | null;
  };

  app.get('/api/football-match-details', async (req, res) => {
    const eventId = typeof req.query.eventId === 'string' ? req.query.eventId.trim() : '';
    const leagueRaw = typeof req.query.league === 'string' ? req.query.league.trim() : 'all';
    if (!eventId || !/^[a-z0-9_-]+$/i.test(eventId)) {
      res.status(400).json({ ok: false, error: 'Missing or invalid eventId' });
      return;
    }

    const slugToQuery = /^[a-z0-9.]+$/i.test(leagueRaw) && leagueRaw.includes('.') ? leagueRaw : 'all';
    try {
      const endpoint = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slugToQuery}/summary?event=${encodeURIComponent(eventId)}`;
      const apiRes = await fetch(endpoint, {
        signal: AbortSignal.timeout(8000),
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      });
      if (!apiRes.ok) {
        res.status(apiRes.status).json({ ok: false, error: 'تعذر جلب تفاصيل المباراة' });
        return;
      }

      const data = (await apiRes.json()) as {
        header?: {
          league?: { name?: string; slug?: string };
          season?: { year?: number; type?: number };
          week?: number;
          competitions?: Array<{
            status?: {
              type?: { state?: string; detail?: string; shortDetail?: string; description?: string };
              displayClock?: string;
            };
            competitors?: Array<{
              homeAway?: string;
              score?: string;
              rank?: number;
              record?: Array<{ displayValue?: string }>;
              team?: { id?: string; displayName?: string; logo?: string; logos?: Array<{ href?: string }> };
            }>;
          }>;
        };
        gameInfo?: {
          venue?: { fullName?: string; address?: { city?: string } };
          attendance?: number;
          officials?: Array<{ fullName?: string; displayName?: string }>;
        };
        boxscore?: {
          teams?: Array<{
            homeAway?: string;
            team?: { id?: string; displayName?: string; logo?: string };
            statistics?: Array<{ name?: string; displayValue?: string; label?: string }>;
          }>;
        };
        rosters?: Array<{
          homeAway?: string;
          formation?: string;
          team?: { id?: string; displayName?: string; logo?: string };
          coach?: { id?: string; displayName?: string; firstName?: string; lastName?: string };
          coaches?: Array<{ id?: string; displayName?: string; firstName?: string; lastName?: string }>;
          roster?: Array<{
            starter?: boolean;
            jersey?: string;
            subbedIn?: boolean;
            subbedOut?: boolean;
            formationPlace?: string;
            position?: { abbreviation?: string; displayName?: string };
            athlete?: {
              id?: string;
              displayName?: string;
              shortName?: string;
              age?: number;
              dateOfBirth?: string;
              citizenship?: string;
              flag?: { href?: string; alt?: string };
              citizenshipCountry?: { abbreviation?: string; alternateId?: string };
              headshot?: { href?: string };
            };
            stats?: Array<{ name?: string; value?: number }>;
            plays?: Array<{ scoringPlay?: boolean; ownGoal?: boolean; redCard?: boolean; yellowCard?: boolean; substitution?: boolean }>;
          }>;
        }>;
        keyEvents?: Array<{
          id?: string;
          text?: string;
          shortText?: string;
          scoringPlay?: boolean;
          clock?: { displayValue?: string };
          period?: { number?: number };
          team?: { id?: string; displayName?: string };
          type?: { text?: string; type?: string };
          participants?: Array<{ athlete?: { id?: string; displayName?: string; shortName?: string } }>;
        }>;
        videos?: Array<{
          id?: string;
          headline?: string;
          duration?: number;
          thumbnail?: string;
          links?: { source?: { HD?: { href?: string }; href?: string }; web?: { href?: string } };
        }>;
      };

      const comp = data.header?.competitions?.[0];
      const homeComp = comp?.competitors?.find((c) => c.homeAway === 'home') ?? comp?.competitors?.[0];
      const awayComp = comp?.competitors?.find((c) => c.homeAway === 'away') ?? comp?.competitors?.[1];
      const homeId = homeComp?.team?.id || '';
      const awayId = awayComp?.team?.id || '';
      const homeScoreNum = Number(homeComp?.score ?? 0) || 0;
      const awayScoreNum = Number(awayComp?.score ?? 0) || 0;

      // Track assist / ownGoal / secondYellow from keyEvents by athlete id & lowercase name
      const assistSet = new Set<string>();
      const ownGoalSet = new Set<string>();
      const secondYellowSet = new Set<string>();
      const yellowCountMap = new Map<string, number>();

      for (const ke of data.keyEvents || []) {
        const typeLow = `${ke.type?.type || ''} ${ke.type?.text || ''} ${ke.shortText || ''} ${ke.text || ''}`.toLowerCase();
        const p0 = ke.participants?.[0]?.athlete;
        const p1 = ke.participants?.[1]?.athlete;
        const key0 = (p0?.id || p0?.shortName || p0?.displayName || '').toLowerCase();
        const key1 = (p1?.id || p1?.shortName || p1?.displayName || '').toLowerCase();

        if ((ke.scoringPlay || typeLow.includes('goal')) && typeLow.includes('own goal') && key0) {
          ownGoalSet.add(key0);
          if (p0?.displayName) ownGoalSet.add(p0.displayName.toLowerCase());
        }
        if ((ke.scoringPlay || typeLow.includes('goal')) && key1) {
          assistSet.add(key1);
          if (p1?.displayName) assistSet.add(p1.displayName.toLowerCase());
        }
        if (typeLow.includes('yellow') && key0) {
          const prev = yellowCountMap.get(key0) || 0;
          yellowCountMap.set(key0, prev + 1);
          if (prev + 1 >= 2 || typeLow.includes('second yellow') || typeLow.includes('red card (2')) {
            secondYellowSet.add(key0);
          }
        }
      }

      const mapPositionAr = (posRaw: string): { label: string; group: 'GK' | 'DEF' | 'MID' | 'FWD' } => {
        const p = posRaw.toUpperCase();
        if (p === 'G' || p === 'GK' || p.includes('GOAL')) return { label: 'حارس مرمى', group: 'GK' };
        if (['D', 'DF', 'CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p) || p.includes('DEF') || p.includes('BACK')) {
          return { label: 'مدافع', group: 'DEF' };
        }
        if (['M', 'MF', 'CM', 'CDM', 'CAM', 'LM', 'RM'].includes(p) || p.includes('MID')) {
          return { label: 'لاعب وسط', group: 'MID' };
        }
        return { label: 'مهاجم', group: 'FWD' };
      };

      const getNumStat = (statsArr: Array<{ name?: string; value?: number }> | undefined, name: string): number => {
        const found = statsArr?.find((s) => s.name === name);
        return typeof found?.value === 'number' ? found.value : 0;
      };

      const calcAge = (ageVal?: number, dob?: string): number | null => {
        if (typeof ageVal === 'number' && ageVal >= 14 && ageVal <= 50) return Math.round(ageVal);
        if (dob) {
          const parsed = new Date(dob);
          if (!Number.isNaN(parsed.getTime())) {
            const diff = Date.now() - parsed.getTime();
            const yrs = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
            if (yrs >= 14 && yrs <= 50) return yrs;
          }
        }
        return null;
      };

      // Data-driven rating strictly derived from real player stats & match events (0-10 scale)
      const computePlayerRating = (
        plStats: Array<{ name?: string; value?: number }> | undefined,
        group: 'GK' | 'DEF' | 'MID' | 'FWD',
        teamGoalsAgainst: number,
        teamWon: boolean,
        teamDrew: boolean,
        hasGoal: boolean,
        hasAssist: boolean,
        hasOwnGoal: boolean,
        hasYellow: boolean,
        hasRed: boolean
      ): number => {
        const goals = getNumStat(plStats, 'totalGoals');
        const assists = getNumStat(plStats, 'goalAssists') + (hasAssist && getNumStat(plStats, 'goalAssists') === 0 ? 1 : 0);
        const shotsOn = getNumStat(plStats, 'shotsOnTarget');
        const totalShots = getNumStat(plStats, 'totalShots');
        const saves = getNumStat(plStats, 'saves');
        const fouls = getNumStat(plStats, 'foulsCommitted');
        const yellowCards = getNumStat(plStats, 'yellowCards') || (hasYellow ? 1 : 0);
        const redCards = getNumStat(plStats, 'redCards') || (hasRed ? 1 : 0);
        const goalsConceded = getNumStat(plStats, 'goalsConceded');

        let rating = 6.0;
        if (teamWon) rating += 0.3;
        else if (!teamDrew) rating -= 0.4;

        rating += (goals > 0 ? goals : hasGoal ? 1 : 0) * 1.1;
        rating += assists * 0.7;
        rating += Math.min(shotsOn * 0.25, 0.8);
        rating += Math.min(Math.max(0, totalShots - shotsOn) * 0.08, 0.3);
        if (group === 'GK') {
          rating += Math.min(saves * 0.35, 1.4);
          if (teamGoalsAgainst === 0) rating += 0.6;
          else rating -= Math.min((goalsConceded || teamGoalsAgainst) * 0.55, 1.8);
        } else if (group === 'DEF') {
          if (teamGoalsAgainst === 0) rating += 0.4;
          else rating -= Math.min(teamGoalsAgainst * 0.25, 0.8);
        }

        rating -= Math.min(fouls * 0.08, 0.35);
        rating -= yellowCards * 0.25;
        if (redCards > 0) rating -= 1.2;
        if (hasOwnGoal) rating -= 1.0;

        return Math.round(Math.min(9.8, Math.max(4.0, rating)) * 10) / 10;
      };

      const parseRoster = (
        r: NonNullable<typeof data.rosters>[number] | undefined,
        teamGoalsFor: number,
        teamGoalsAgainst: number
      ) => {
        const teamWon = teamGoalsFor > teamGoalsAgainst;
        const teamDrew = teamGoalsFor === teamGoalsAgainst;

        const list = (r?.roster || []).map((pl) => {
          const rawName = pl.athlete?.shortName || pl.athlete?.displayName || 'لاعب';
          const displayLow = (pl.athlete?.displayName || '').toLowerCase();
          const shortLow = (pl.athlete?.shortName || '').toLowerCase();
          const aidLow = (pl.athlete?.id || '').toLowerCase();
          const posInfo = mapPositionAr(pl.position?.abbreviation || pl.position?.displayName || '');
          const headshot =
            pl.athlete?.headshot?.href ||
            (pl.athlete?.id ? `https://a.espncdn.com/i/headshots/soccer/players/full/${pl.athlete.id}.png` : null);
          const yellowCard = Boolean(pl.stats?.some((s) => s.name === 'yellowCards' && (s.value ?? 0) > 0));
          const redCard = Boolean(pl.stats?.some((s) => s.name === 'redCards' && (s.value ?? 0) > 0));
          const goalScored = Boolean(pl.stats?.some((s) => s.name === 'totalGoals' && (s.value ?? 0) > 0));
          const assistMade =
            Boolean(pl.stats?.some((s) => s.name === 'goalAssists' && (s.value ?? 0) > 0)) ||
            assistSet.has(aidLow) ||
            assistSet.has(shortLow) ||
            assistSet.has(displayLow);
          const ownGoal =
            ownGoalSet.has(aidLow) || ownGoalSet.has(shortLow) || ownGoalSet.has(displayLow);
          const secondYellow =
            secondYellowSet.has(aidLow) || secondYellowSet.has(shortLow) || secondYellowSet.has(displayLow);
          const hasMatchStats = Boolean(pl.stats && pl.stats.length > 0);
          const rating =
            comp?.status?.type?.state !== 'pre' && (pl.starter || pl.subbedIn || hasMatchStats)
              ? computePlayerRating(
                  pl.stats,
                  posInfo.group,
                  teamGoalsAgainst,
                  teamWon,
                  teamDrew,
                  goalScored,
                  assistMade,
                  ownGoal,
                  yellowCard,
                  redCard
                )
              : null;

          const age = calcAge(pl.athlete?.age, pl.athlete?.dateOfBirth);
          const countryCode =
            pl.athlete?.citizenshipCountry?.abbreviation ||
            pl.athlete?.citizenshipCountry?.alternateId ||
            (pl.athlete?.flag?.alt ? pl.athlete.flag.alt.slice(0, 3).toUpperCase() : '') ||
            null;
          const countryName = pl.athlete?.citizenship || pl.athlete?.flag?.alt || null;
          const flagUrl = pl.athlete?.flag?.href || null;

          const rawFullNameEn = pl.athlete?.displayName || pl.athlete?.shortName || '';
          return {
            nameAr: transliterateTextToArabic(rawName),
            rawNameEn: rawFullNameEn || null,
            jersey: pl.jersey || '-',
            positionAr: posInfo.label,
            group: posInfo.group,
            starter: Boolean(pl.starter),
            subbedIn: Boolean(pl.subbedIn),
            subbedOut: Boolean(pl.subbedOut),
            place: Number(pl.formationPlace || '99') || 99,
            headshot: headshot ? headshot.replace(/^http:\/\//i, 'https://') : null,
            yellowCard,
            redCard,
            secondYellow,
            goalScored,
            ownGoal,
            assist: assistMade,
            rating,
            age,
            countryCode,
            countryName,
            flagUrl,
          };
        });

        const rawCoach =
          r?.coach?.displayName ||
          (r?.coach?.firstName || r?.coach?.lastName
            ? `${r?.coach?.firstName || ''} ${r?.coach?.lastName || ''}`.trim()
            : '') ||
          r?.coaches?.[0]?.displayName ||
          '';

        return {
          teamNameAr: translateClubName(r?.team?.displayName || ''),
          teamNameEn: r?.team?.displayName || null,
          formation: r?.formation || '4-3-3',
          coachAr: rawCoach ? transliterateTextToArabic(rawCoach) : null,
          starters: list.filter((p) => p.starter).sort((a, b) => a.place - b.place),
          substitutes: list.filter((p) => !p.starter),
        };
      };

      const homeRosterObj =
        data.rosters?.find((r) => r.homeAway === 'home' || (homeId && r.team?.id === homeId)) ??
        data.rosters?.[0];
      const awayRosterObj =
        data.rosters?.find((r) => r.homeAway === 'away' || (awayId && r.team?.id === awayId)) ??
        data.rosters?.[1];

      const homeBox =
        data.boxscore?.teams?.find((t) => t.homeAway === 'home' || (homeId && t.team?.id === homeId)) ??
        data.boxscore?.teams?.[0];
      const awayBox =
        data.boxscore?.teams?.find((t) => t.homeAway === 'away' || (awayId && t.team?.id === awayId)) ??
        data.boxscore?.teams?.[1];

      const statDefs: Array<{ key: string; labelAr: string; pct?: boolean }> = [
        { key: 'possessionPct', labelAr: 'الاستحواذ %' },
        { key: 'totalShots', labelAr: 'إجمالي التسديدات' },
        { key: 'shotsOnTarget', labelAr: 'التسديدات على المرمى' },
        { key: 'wonCorners', labelAr: 'الضربات الركنية' },
        { key: 'totalPasses', labelAr: 'إجمالي التمريرات' },
        { key: 'accuratePasses', labelAr: 'التمريرات الصحيحة' },
        { key: 'saves', labelAr: 'تصديات الحارس' },
        { key: 'foulsCommitted', labelAr: 'الأخطاء' },
        { key: 'offsides', labelAr: 'حالات التسلل' },
        { key: 'yellowCards', labelAr: 'البطاقات الصفراء' },
        { key: 'redCards', labelAr: 'البطاقات الحمراء' },
      ];

      const getStat = (box: typeof homeBox, key: string) =>
        box?.statistics?.find((s) => s.name === key)?.displayValue || '0';

      const stats = statDefs
        .map((def) => ({
          key: def.key,
          labelAr: def.labelAr,
          homeVal: getStat(homeBox, def.key),
          awayVal: getStat(awayBox, def.key),
        }))
        .filter((s) => s.homeVal !== '0' || s.awayVal !== '0' || s.key === 'possessionPct' || s.key === 'totalShots');

      const mapEventType = (rawType: string, isGoal: boolean): { kind: 'goal' | 'yellow' | 'red' | 'sub' | 'info'; labelAr: string } => {
        const t = rawType.toLowerCase();
        if (isGoal || t.includes('goal') || t.includes('penalty---scored')) return { kind: 'goal', labelAr: 'هدف' };
        if (t.includes('yellow')) return { kind: 'yellow', labelAr: 'بطاقة صفراء' };
        if (t.includes('red')) return { kind: 'red', labelAr: 'بطاقة حمراء' };
        if (t.includes('sub')) return { kind: 'sub', labelAr: 'تبديل' };
        return { kind: 'info', labelAr: 'حدث' };
      };

      const events = (data.keyEvents || []).map((ke) => {
        const typeInfo = mapEventType(ke.type?.type || ke.type?.text || '', Boolean(ke.scoringPlay));
        const mainPlayerRaw =
          ke.participants?.[0]?.athlete?.shortName ||
          ke.participants?.[0]?.athlete?.displayName ||
          '';
        const secondPlayerRaw =
          ke.participants?.[1]?.athlete?.shortName ||
          ke.participants?.[1]?.athlete?.displayName ||
          '';
        const mainAr = mainPlayerRaw ? transliterateTextToArabic(mainPlayerRaw) : '';
        const secondAr = secondPlayerRaw ? transliterateTextToArabic(secondPlayerRaw) : '';
        const teamNameAr = ke.team?.displayName ? translateClubName(ke.team.displayName) : '';
        const side: 'home' | 'away' | 'neutral' =
          ke.team?.id && ke.team.id === homeId ? 'home' : ke.team?.id && ke.team.id === awayId ? 'away' : 'neutral';

        let descriptionAr = `${typeInfo.labelAr}`;
        if (typeInfo.kind === 'goal') {
          const isOwn = (ke.type?.text || ke.shortText || ke.text || '').toLowerCase().includes('own goal');
          descriptionAr = mainAr
            ? isOwn
              ? `هدف ذاتي سجله ${mainAr}`
              : `هدف سجله ${mainAr}`
            : 'هدف في المباراة';
        } else if (typeInfo.kind === 'sub') {
          descriptionAr = mainAr && secondAr ? `دخول ${mainAr} وخروج ${secondAr}` : mainAr ? `تبديل: ${mainAr}` : 'تبديل تكتيكي';
        } else if (typeInfo.kind === 'yellow' || typeInfo.kind === 'red') {
          descriptionAr = mainAr ? `${typeInfo.labelAr} على ${mainAr}` : typeInfo.labelAr;
        } else if (ke.shortText) {
          descriptionAr = transliterateTextToArabic(ke.shortText);
        }

        return {
          id: ke.id || `${ke.clock?.displayValue || ''}_${Math.random()}`,
          minute: ke.clock?.displayValue || '-',
          period: ke.period?.number || 1,
          kind: typeInfo.kind,
          labelAr: typeInfo.labelAr,
          descriptionAr,
          teamNameAr,
          side,
        };
      });

      const commentary = (
        (data as { commentary?: Array<{ sequence?: number; time?: { displayValue?: string }; text?: string; play?: { scoringPlay?: boolean; type?: { text?: string }; team?: { id?: string } } }> }).commentary || []
      )
        .filter((c) => Boolean(c.text && c.text.trim()))
        .map((c, idx) => {
          const textEn = (c.text || '').trim();
          const low = textEn.toLowerCase();
          const kind: 'goal' | 'shot' | 'corner' | 'card' | 'sub' | 'foul' | 'kickoff' | 'info' =
            c.play?.scoringPlay || low.includes('goal!')
              ? 'goal'
              : low.includes('attempt') || low.includes('hits the')
                ? 'shot'
                : low.includes('corner')
                  ? 'corner'
                  : low.includes('yellow card') || low.includes('red card')
                    ? 'card'
                    : low.includes('substitution')
                      ? 'sub'
                      : low.includes('foul') || low.includes('offside')
                        ? 'foul'
                        : low.includes('begins') || low.includes('ends')
                          ? 'kickoff'
                          : 'info';
          const tid = c.play?.team?.id || '';
          const side: 'home' | 'away' | 'neutral' =
            tid && tid === homeId ? 'home' : tid && tid === awayId ? 'away' : 'neutral';
          return {
            id: `cm_${idx}_${c.sequence ?? idx}`,
            sequence: Number(c.sequence ?? idx),
            minute: c.time?.displayValue || '-',
            textAr: translateCommentaryToArabic(textEn),
            textEn,
            kind,
            isScoring: Boolean(c.play?.scoringPlay || kind === 'goal'),
            side,
          };
        });

      const resolvedSlug = data.header?.league?.slug || slugToQuery;
      const leagueNameAr = translateLeagueName(
        data.header?.league?.name || '',
        resolvedSlug,
        'البطولة'
      );
      const compMeta = getCompetitionMetaAr(resolvedSlug, data.header?.league?.name || '');

      const venueRaw = data.gameInfo?.venue?.fullName || '';
      const refereeRaw = data.gameInfo?.officials?.[0]?.fullName || data.gameInfo?.officials?.[0]?.displayName || '';
      const rawBroadcasts = (
        (data as { broadcasts?: Array<{ media?: { shortName?: string }; names?: string[] }> }).broadcasts || []
      )
        .flatMap((b) => [...(b.names || []), b.media?.shortName || ''])
        .filter((n): n is string => Boolean(n && n.trim()));
      const broadcasts = getLeagueBroadcasters(resolvedSlug, rawBroadcasts);

      const videos: MatchHighlightClip[] = (data.videos || [])
        .map((v) => {
          const headline = (v.headline || '').trim();
          const lowH = headline.toLowerCase();
          const clipKind: 'goal' | 'summary' | 'highlight' =
            lowH.includes('goal') || lowH.includes('scores') || lowH.includes('penalty')
              ? 'goal'
              : lowH.includes('highlight') || lowH.includes('recap') || lowH.includes('summary')
                ? 'summary'
                : 'highlight';
          return {
            id: v.id || crypto.randomUUID(),
            titleAr: headline ? translateCommentaryToArabic(headline) : 'ملخص فيديو للمباراة',
            clipKind,
            durationSec: Number(v.duration || 0),
            thumbnail: v.thumbnail || null,
            videoUrl: v.links?.source?.HD?.href || v.links?.source?.href || null,
          };
        })
        .filter((v) => Boolean(v.videoUrl));

      const statusStateRaw = comp?.status?.type?.state;
      const statusState: 'in' | 'pre' | 'post' =
        statusStateRaw === 'in' || statusStateRaw === 'post' ? statusStateRaw : 'pre';

      const weekNum = typeof data.header?.week === 'number' && data.header.week > 0 ? data.header.week : null;
      const roundAr = weekNum ? `موسم عادي · مباراة الأسبوع ${weekNum}` : undefined;

      const homeLineupParsed = parseRoster(homeRosterObj, homeScoreNum, awayScoreNum);
      const awayLineupParsed = parseRoster(awayRosterObj, awayScoreNum, homeScoreNum);

      // Verify ESPN headshots fast & batch-fill all missing/404 player faces + real official Arabic player/team names
      const allLineupPlayers = [
        ...homeLineupParsed.starters,
        ...homeLineupParsed.substitutes,
        ...awayLineupParsed.starters,
        ...awayLineupParsed.substitutes,
      ];
      const playerEnNames = allLineupPlayers
        .map((p) => p.rawNameEn)
        .filter((n): n is string => Boolean(n));
      const lineupTeamEnNames = [homeLineupParsed.teamNameEn, awayLineupParsed.teamNameEn].filter(
        (n): n is string => Boolean(n && !lookupKnownClubAr(n))
      );

      const [, resolvedPlayerAr, resolvedTeamAr] = await Promise.all([
        enrichPlayersWithRealFaces(allLineupPlayers),
        playerEnNames.length > 0
          ? resolveArabicNamesBatch(playerEnNames, 'player')
          : Promise.resolve(new Map<string, string>()),
        lineupTeamEnNames.length > 0
          ? resolveArabicNamesBatch(lineupTeamEnNames, 'team')
          : Promise.resolve(new Map<string, string>()),
      ]);

      for (const p of allLineupPlayers) {
        if (p.rawNameEn) {
          const realAr = resolvedPlayerAr.get(p.rawNameEn.toLowerCase());
          if (realAr) p.nameAr = realAr;
        }
      }
      if (homeLineupParsed.teamNameEn) {
        const homeAr = resolvedTeamAr.get(homeLineupParsed.teamNameEn.toLowerCase());
        if (homeAr) homeLineupParsed.teamNameAr = homeAr;
      }
      if (awayLineupParsed.teamNameEn) {
        const awayAr = resolvedTeamAr.get(awayLineupParsed.teamNameEn.toLowerCase());
        if (awayAr) awayLineupParsed.teamNameAr = awayAr;
      }

      res.json({
        ok: true,
        leagueNameAr,
        leagueLogo: compMeta.leagueLogo,
        competitionTypeAr: compMeta.competitionTypeAr,
        roundAr,
        statusState,
        clock: comp?.status?.displayClock || comp?.status?.type?.shortDetail || '',
        venueAr: venueRaw ? transliterateTextToArabic(venueRaw) : '',
        refereeAr: refereeRaw ? transliterateTextToArabic(refereeRaw) : '',
        attendance: Number(data.gameInfo?.attendance || 0),
        broadcasts,
        homeLineup: homeLineupParsed,
        awayLineup: awayLineupParsed,
        stats,
        events,
        commentary,
        videos,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'تعذر جلب التشكيلة والإحصائيات حالياً' });
    }
  });

  app.get('/api/championships', (_req, res) => {
    res.json({
      ok: true,
      championships: CHAMPIONSHIPS_CATALOG.filter((c) => !isWomensCompetition(c.slug, c.nameAr)),
    });
  });

  // Strict allowlist proxy for official football player/club/league artwork (avoids Wikimedia/CDN CORS/403 issues)
  const ALLOWED_FOOTBALL_IMG_HOSTS = new Set([
    'a.espncdn.com',
    's.espncdn.com',
    'r2.thesportsdb.com',
    'www.thesportsdb.com',
    'upload.wikimedia.org',
    'thumb.wikimedia.org',
  ]);

  app.get('/api/football-img', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).end();
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).end();
      return;
    }
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      !ALLOWED_FOOTBALL_IMG_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      res.status(403).end();
      return;
    }
    try {
      const upstream = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(7000),
        headers: {
          'User-Agent': 'ThematApp/1.0 (https://themat.app)',
          Accept: 'image/webp,image/png,image/jpeg,image/svg+xml,image/*,*/*;q=0.8',
        },
      });
      if (!upstream.ok) {
        res.status(upstream.status).end();
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) {
        res.status(415).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  // Cached media resolvers for real Player Faces, Team Crests & League Badges
  const mediaCache = new Map<string, { at: number; url: string | null }>();
  const mediaInflight = new Map<string, Promise<string | null>>();

  const stripDiacritics = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[łŁ]/g, 'l')
      .replace(/[øØ]/g, 'o')
      .replace(/[ß]/g, 'ss')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const FOOTBALLER_DESC_RE =
    /football|soccer|midfield|forward|defender|goalkeeper|player|striker|winger|full-back|centre-back|center-back|attacker|coach|manager/i;

  function isValidPlayerThumb(url?: string | null): boolean {
    if (!url || !/^https?:\/\//i.test(url)) return false;
    const low = url.toLowerCase();
    if (low.includes('default-team-logo') || low.includes('.svg')) return false;
    return true;
  }

  async function resolveWithCache(
    key: string,
    fetcher: () => Promise<{ url: string | null; retryable?: boolean }>
  ): Promise<string | null> {
    const hit = mediaCache.get(key);
    const ttl = hit?.url ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000;
    if (hit && Date.now() - hit.at < ttl) return hit.url;

    const existing = mediaInflight.get(key);
    if (existing) return existing;

    const p = fetcher()
      .catch(() => ({ url: null, retryable: true }))
      .then((resObj) => {
        if (!resObj.retryable) {
          mediaCache.set(key, { at: Date.now(), url: resObj.url });
        }
        mediaInflight.delete(key);
        return resObj.url;
      });
    mediaInflight.set(key, p);
    return p;
  }

  async function fetchWikiPlayerSearch(rawName: string): Promise<{ url: string | null; retryable?: boolean }> {
    const cleanName = rawName.replace(/\s+/g, ' ').trim();
    const normFull = stripDiacritics(cleanName);
    const tokens = normFull.split(' ').filter((t) => t.length >= 2);
    const lastName = tokens[tokens.length - 1] || '';
    const firstName = tokens[0] || '';
    if (!lastName) return { url: null };

    try {
      const u =
        `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2` +
        `&generator=search&gsrlimit=4&gsrsearch=${encodeURIComponent(`${cleanName} footballer`)}` +
        `&prop=pageimages|description&piprop=thumbnail&pithumbsize=240`;
      const r = await fetch(u, {
        signal: AbortSignal.timeout(4500),
        headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0 (https://themat.app)' },
      });
      if (r.status === 429 || r.status >= 500) return { url: null, retryable: true };
      if (!r.ok) return { url: null };
      const d = (await r.json()) as {
        query?: {
          pages?: Array<{
            index?: number;
            title?: string;
            description?: string;
            thumbnail?: { source?: string };
          }>;
        };
      };
      const pages = (d?.query?.pages || []).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
      const matched = pages.find((p) => {
        if (!isValidPlayerThumb(p.thumbnail?.source)) return false;
        const desc = p.description || '';
        if (desc && !FOOTBALLER_DESC_RE.test(desc)) return false;
        const normTitle = stripDiacritics(p.title || '');
        const hasLast = normTitle.includes(lastName);
        const hasFirst = tokens.length <= 1 || normTitle.includes(firstName) || normTitle.includes(firstName.slice(0, 3));
        return hasLast && hasFirst;
      });
      if (matched?.thumbnail?.source) {
        return { url: WIKI_PROXY(matched.thumbnail.source) };
      }
      return { url: null };
    } catch {
      return { url: null, retryable: true };
    }
  }

  async function resolvePlayerFacesBatch(rawNames: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const unique = Array.from(
      new Set(rawNames.map((n) => (n || '').replace(/\s+/g, ' ').trim()).filter((n) => n.length >= 2))
    );
    const toQuery: string[] = [];

    for (const name of unique) {
      const k = `p:${name.toLowerCase()}`;
      const hit = mediaCache.get(k);
      if (hit && Date.now() - hit.at < (hit.url ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000)) {
        if (hit.url) out.set(name.toLowerCase(), hit.url);
      } else {
        toQuery.push(name);
      }
    }

    // 1) Fast single-request Wikipedia pageimages batch (up to 40 titles per request, zero rate limit!)
    const missedAfterBatch: string[] = [];
    for (let i = 0; i < toQuery.length; i += 40) {
      const chunk = toQuery.slice(i, i + 40);
      try {
        const u =
          `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1` +
          `&prop=pageimages|description&piprop=thumbnail&pithumbsize=240&titles=${encodeURIComponent(chunk.join('|'))}`;
        const r = await fetch(u, {
          signal: AbortSignal.timeout(5500),
          headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0 (https://themat.app)' },
        });
        if (!r.ok) {
          missedAfterBatch.push(...chunk);
          continue;
        }
        const d = (await r.json()) as {
          query?: {
            normalized?: Array<{ from: string; to: string }>;
            redirects?: Array<{ from: string; to: string }>;
            pages?: Array<{
              title?: string;
              missing?: boolean;
              description?: string;
              thumbnail?: { source?: string };
            }>;
          };
        };

        const normMap = new Map<string, string>();
        for (const n of d?.query?.normalized || []) normMap.set(n.from, n.to);
        const redirMap = new Map<string, string>();
        for (const rd of d?.query?.redirects || []) redirMap.set(rd.from, rd.to);

        const pageByTitle = new Map<string, { description?: string; thumbnail?: { source?: string }; missing?: boolean }>();
        for (const pg of d?.query?.pages || []) {
          if (pg.title) pageByTitle.set(pg.title, pg);
        }

        for (const origName of chunk) {
          let cur = normMap.get(origName) || origName;
          for (let step = 0; step < 3 && redirMap.has(cur); step++) cur = redirMap.get(cur)!;
          const pg = pageByTitle.get(cur);
          const desc = pg?.description || '';
          const thumb = pg?.thumbnail?.source;
          const isDisambig = /topics referred to by the same term/i.test(desc);
          if (pg && !pg.missing && !isDisambig && isValidPlayerThumb(thumb) && (!desc || FOOTBALLER_DESC_RE.test(desc))) {
            const proxied = WIKI_PROXY(thumb!);
            mediaCache.set(`p:${origName.toLowerCase()}`, { at: Date.now(), url: proxied });
            out.set(origName.toLowerCase(), proxied);
          } else {
            missedAfterBatch.push(origName);
          }
        }
      } catch {
        missedAfterBatch.push(...chunk);
      }
    }

    // 2) For disambiguated/diacritic misses (e.g. Luis Díaz, Kim Min-jae, Josip Stanišić), run strictly verified search
    const cappedSearch = missedAfterBatch.slice(0, 18);
    const batchSize = 6;
    for (let i = 0; i < cappedSearch.length; i += batchSize) {
      const slice = cappedSearch.slice(i, i + batchSize);
      await Promise.all(
        slice.map(async (name) => {
          const k = `p:${name.toLowerCase()}`;
          const resUrl = await resolveWithCache(k, () => fetchWikiPlayerSearch(name));
          if (resUrl) out.set(name.toLowerCase(), resUrl);
        })
      );
    }

    return out;
  }

  async function enrichPlayersWithRealFaces(
    players: Array<{ rawNameEn?: string | null; headshot?: string | null }>
  ): Promise<void> {
    if (players.length === 0) return;

    // Step 1: Quickly check ESPN headshot URLs (ESPN often returns 404 for soccer players!)
    const checkedValid = new Map<string, boolean>();
    const espnUrls = Array.from(
      new Set(
        players
          .map((p) => p.headshot)
          .filter((u): u is string => Boolean(u && u.includes('a.espncdn.com/i/headshots/')))
      )
    );
    const HEAD_BATCH = 14;
    for (let i = 0; i < espnUrls.length; i += HEAD_BATCH) {
      const slice = espnUrls.slice(i, i + HEAD_BATCH);
      await Promise.all(
        slice.map(async (url) => {
          try {
            const hr = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(2200) });
            checkedValid.set(url, hr.ok);
          } catch {
            checkedValid.set(url, false);
          }
        })
      );
    }

    // Step 2: Collect all players missing a working headshot and resolve them in 1 batch!
    const needLookup: string[] = [];
    for (const p of players) {
      const hasValidEspn = p.headshot ? checkedValid.get(p.headshot) !== false : false;
      if (!hasValidEspn && p.rawNameEn) {
        needLookup.push(p.rawNameEn);
      }
    }

    const wikiFaces = needLookup.length > 0 ? await resolvePlayerFacesBatch(needLookup) : new Map<string, string>();

    for (const p of players) {
      const hasValidEspn = p.headshot ? checkedValid.get(p.headshot) !== false : false;
      if (!hasValidEspn) {
        const replacement = p.rawNameEn ? wikiFaces.get(p.rawNameEn.toLowerCase()) || null : null;
        p.headshot = replacement;
      }
    }
  }

  async function resolveTeamLogoSingle(rawName: string): Promise<{ url: string | null; retryable?: boolean }> {
    const clean = rawName.replace(/\s+/g, ' ').trim();
    if (!clean || clean.length < 2) return { url: null };

    // 1) ESPN team search v2 (catches Al Ahly 10207, Wydad AC 8625, etc. with crisp HTTP 200 logos)
    try {
      const eu = `https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(clean)}&type=team&limit=4`;
      const er = await fetch(eu, {
        signal: AbortSignal.timeout(4000),
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      });
      if (er.ok) {
        const ed = (await er.json()) as {
          results?: Array<{
            contents?: Array<{
              displayName?: string;
              subtitle?: string;
              image?: { default?: string };
              link?: { web?: string };
            }>;
          }>;
        };
        const items = ed?.results?.[0]?.contents || [];
        const soccerHit = items.find(
          (c) =>
            c.image?.default &&
            !c.image.default.includes('default-team-logo') &&
            (/soccer/i.test(c.subtitle || '') || /soccer/i.test(c.link?.web || '') || /soccer/i.test(c.image.default))
        );
        if (soccerHit?.image?.default) {
          return { url: soccerHit.image.default.replace(/^http:\/\//i, 'https://') };
        }
      }
    } catch {
      // fallback below
    }

    // 2) Wikipedia pageimages / infobox logo search
    try {
      const su =
        `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2` +
        `&generator=search&gsrlimit=2&gsrsearch=${encodeURIComponent(`${clean} football club`)}` +
        `&prop=pageimages|images&piprop=thumbnail&pithumbsize=200&imlimit=80`;
      const sr = await fetch(su, {
        signal: AbortSignal.timeout(4500),
        headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0 (https://themat.app)' },
      });
      if (sr.status === 429 || sr.status >= 500) return { url: null, retryable: true };
      if (sr.ok) {
        const sd = (await sr.json()) as {
          query?: {
            pages?: Array<{
              index?: number;
              title?: string;
              thumbnail?: { source?: string };
              images?: Array<{ title?: string }>;
            }>;
          };
        };
        const pages = (sd?.query?.pages || []).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
        const clubTokens = stripDiacritics(clean)
          .split(' ')
          .filter((t) => t.length >= 4 && !/^(club|team|sport|football|soccer|athletic|atletico|sporting|united|city|real|fc|sc|ac|as|de|la|el|al)$/.test(t));
        for (const pg of pages) {
          const allImgs = (pg.images || []).map((i) => i.title || '');
          const isBadImg = (t: string) =>
            /(wiki|commons|kit|flag|star|ambox|icon|medal|trophy|cup|stadium|gate|tifo|question|arrow|increase|decrease|steady|gold|silver|bronze|bandera|uniform|shirt|jersey)/i.test(t) ||
            /\.jpe?g$/i.test(t);
          const logoFile =
            allImgs.find((t) => /(logo|crest|badge|emblem|escudo|blason)/i.test(t) && !isBadImg(t)) ||
            allImgs.find(
              (t) =>
                /\.(svg|png)$/i.test(t) &&
                !isBadImg(t) &&
                clubTokens.some((tok) => stripDiacritics(t).includes(tok))
            );
          if (logoFile) {
            const iu =
              `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2` +
              `&titles=${encodeURIComponent(logoFile)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=200`;
            const ir = await fetch(iu, {
              signal: AbortSignal.timeout(4000),
              headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0 (https://themat.app)' },
            });
            if (ir.ok) {
              const id = (await ir.json()) as {
                query?: { pages?: Array<{ imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string }> }> };
              };
              const info = id?.query?.pages?.[0]?.imageinfo?.[0];
              const finalUrl = info?.thumburl || info?.url;
              if (finalUrl && info?.mime?.startsWith('image/')) {
                return { url: WIKI_PROXY(finalUrl) };
              }
            }
          }
          if (pg.thumbnail?.source && /logo|crest|badge|emblem/i.test(pg.thumbnail.source)) {
            return { url: WIKI_PROXY(pg.thumbnail.source) };
          }
        }
      }
    } catch {
      // fallback below
    }

    // 3) Soft fallback: TheSportsDB (never cache 429)
    try {
      const sdbQuery = encodeURIComponent(clean.replace(/\s+/g, '_'));
      const r = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${sdbQuery}`, {
        signal: AbortSignal.timeout(4000),
        headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0' },
      });
      if (r.status === 429) return { url: null, retryable: true };
      if (r.ok) {
        const d = (await r.json()) as {
          teams?: Array<{ strSport?: string; strBadge?: string | null; strLogo?: string | null }> | null;
        };
        const hit = (d?.teams || []).find((t) => t.strSport && t.strSport.toLowerCase() === 'soccer');
        const badge = hit?.strBadge || hit?.strLogo || null;
        if (badge && badge.startsWith('http')) return { url: badge.replace(/^http:\/\//i, 'https://') };
      }
    } catch {
      return { url: null, retryable: true };
    }

    return { url: null };
  }

  async function resolveTeamLogosBatch(names: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const unique = Array.from(new Set(names.map((n) => n.trim()).filter((n) => n.length >= 2)));
    const BATCH = 6;
    for (let i = 0; i < unique.length; i += BATCH) {
      const slice = unique.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (name) => {
          const url = await resolveWithCache(`t:${name.toLowerCase()}`, () => resolveTeamLogoSingle(name));
          if (url) out.set(name.toLowerCase(), url);
        })
      );
    }
    return out;
  }

  app.get('/api/football-media/player', async (req, res) => {
    const nameRaw = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    const teamRaw = typeof req.query.team === 'string' ? req.query.team.trim() : '';
    if (!nameRaw || nameRaw.length < 2 || nameRaw.length > 80) {
      res.json({ ok: true, url: null });
      return;
    }

    const cacheKey = `p:${nameRaw.toLowerCase()}`;
    const url = await resolveWithCache(cacheKey, async () => {
      // 1) Try exact Wikipedia batch first (fast, high-accuracy, zero 429)
      const batch = await resolvePlayerFacesBatch([nameRaw]);
      const batchHit = batch.get(nameRaw.toLowerCase());
      if (batchHit) return { url: batchHit };

      // 2) Try strictly verified Wikipedia search
      const searchHit = await fetchWikiPlayerSearch(nameRaw);
      if (searchHit.url) return searchHit;

      // 3) Soft fallback: TheSportsDB transparent cutout (only when Wikipedia misses)
      try {
        const sdbQuery = encodeURIComponent(nameRaw.replace(/\s+/g, '_'));
        const r = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=${sdbQuery}`, {
          signal: AbortSignal.timeout(4000),
          headers: { Accept: 'application/json', 'User-Agent': 'ThematApp/1.0' },
        });
        if (r.status === 429) return { url: null, retryable: true };
        if (r.ok) {
          const d = (await r.json()) as {
            player?: Array<{
              strSport?: string;
              strTeam?: string;
              strCutout?: string | null;
              strThumb?: string | null;
            }> | null;
          };
          const soccerPlayers = (d?.player || []).filter(
            (p) => !p.strSport || p.strSport.toLowerCase() === 'soccer'
          );
          const teamLow = teamRaw.toLowerCase();
          const best =
            (teamLow
              ? soccerPlayers.find((p) => (p.strTeam || '').toLowerCase().includes(teamLow))
              : undefined) || soccerPlayers[0];
          const rawImg = best?.strCutout || best?.strThumb || null;
          if (rawImg && rawImg.startsWith('http')) {
            return { url: rawImg.replace(/^http:\/\//i, 'https://') };
          }
        }
      } catch {
        return { url: null, retryable: true };
      }
      return { url: null, retryable: Boolean(searchHit.retryable) };
    });

    res.setHeader('Cache-Control', url ? 'public, max-age=3600' : 'no-store');
    res.json({ ok: true, url });
  });

  app.get('/api/football-media/team', async (req, res) => {
    const nameRaw = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    if (!nameRaw || nameRaw.length < 2 || nameRaw.length > 80) {
      res.json({ ok: true, url: null });
      return;
    }

    const url = await resolveWithCache(`t:${nameRaw.toLowerCase()}`, () => resolveTeamLogoSingle(nameRaw));
    res.setHeader('Cache-Control', url ? 'public, max-age=3600' : 'no-store');
    res.json({ ok: true, url });
  });

  app.get('/api/football-media/league', async (req, res) => {
    const slug = typeof req.query.slug === 'string' ? req.query.slug.trim() : '';
    const nameRaw = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    const catalogHit = slug ? CHAMPIONSHIPS_CATALOG.find((c) => c.slug === slug) : undefined;
    if (catalogHit?.logoUrl) {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json({ ok: true, url: catalogHit.logoUrl });
      return;
    }

    const cacheKey = `l:${(slug || nameRaw).toLowerCase()}`;
    const url = await resolveWithCache(cacheKey, async () => {
      if (slug && /^[a-z0-9._-]+$/i.test(slug)) {
        try {
          const er = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard`, {
            signal: AbortSignal.timeout(4500),
            headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
          });
          if (er.ok) {
            const ed = (await er.json()) as { leagues?: Array<{ logos?: Array<{ href?: string }> }> };
            const href = ed?.leagues?.[0]?.logos?.[0]?.href || '';
            if (href && !href.includes('default-team-logo')) {
              return { url: href.replace(/^http:\/\//i, 'https://') };
            }
          }
        } catch {
          return { url: null, retryable: true };
        }
      }
      return { url: null };
    });

    res.setHeader('Cache-Control', url ? 'public, max-age=3600' : 'no-store');
    res.json({ ok: true, url });
  });

  app.get('/api/league-standings', async (req, res) => {
    const slug = typeof req.query.league === 'string' ? req.query.league.trim() : '';
    if (!slug || !/^[a-z0-9._-]+$/i.test(slug) || isWomensCompetition(slug, slug)) {
      res.status(400).json({ ok: false, error: 'بطولة غير صالحة' });
      return;
    }

    const meta = CHAMPIONSHIPS_CATALOG.find((c) => c.slug === slug);
    const leagueInfo = meta || {
      slug,
      nameAr: translateLeagueName(slug, slug, 'بطولة كروية'),
      subtitleAr: '',
      category: 'clubs' as const,
      isTop: false,
      logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/4.png',
    };

    try {
      const [standRes, statsRes, matches] = await Promise.all([
        fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(slug)}/standings`, {
          signal: AbortSignal.timeout(7000),
          headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
        }).catch(() => null),
        fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(slug)}/statistics`, {
          signal: AbortSignal.timeout(7000),
          headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
        }).catch(() => null),
        fetchEspnLeague(slug, leagueInfo.nameAr),
      ]);

      type RawStandEntry = {
        team?: { id?: string; displayName?: string; shortDisplayName?: string; abbreviation?: string; logos?: Array<{ href?: string }> };
        note?: { color?: string; description?: string; rank?: number };
        stats?: Array<{ name?: string; displayValue?: string; value?: number }>;
      };

      const groups: Array<{
        groupNameAr: string;
        rows: Array<{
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
        }>;
      }> = [];

      if (standRes && standRes.ok) {
        const standJson = (await standRes.json()) as {
          name?: string;
          standings?: { entries?: RawStandEntry[] };
          children?: Array<{ name?: string; standings?: { entries?: RawStandEntry[] } }>;
        };
        const rawChildren = standJson.children && standJson.children.length > 0
          ? standJson.children
          : standJson.standings?.entries
            ? [{ name: standJson.name || leagueInfo.nameAr, standings: standJson.standings }]
            : [];

        for (const ch of rawChildren) {
          const entries = ch.standings?.entries || [];
          if (entries.length === 0) continue;
          const rows = entries.map((ent, idx) => {
            const getNum = (k: string, fb = 0) => {
              const st = ent.stats?.find((s) => s.name === k);
              return typeof st?.value === 'number' ? st.value : Number(st?.displayValue || fb) || fb;
            };
            const zoneInfo = translateStandingNoteAr(ent.note?.description, ent.note?.color);
            return {
              rank: getNum('rank', idx + 1) || idx + 1,
              teamId: ent.team?.id || `t_${idx}`,
              teamNameEn: ent.team?.displayName || ent.team?.shortDisplayName || null,
              teamNameAr: translateClubName(ent.team?.displayName || ent.team?.shortDisplayName || 'فريق'),
              teamLogo: ent.team?.logos?.[0]?.href || null,
              played: getNum('gamesPlayed'),
              won: getNum('wins'),
              drawn: getNum('ties'),
              lost: getNum('losses'),
              gf: getNum('pointsFor'),
              ga: getNum('pointsAgainst'),
              gd: getNum('pointDifferential'),
              points: getNum('points'),
              zone: zoneInfo.zone,
              zoneLabelAr: zoneInfo.labelAr,
            };
          }).sort((a, b) => a.rank - b.rank || b.points - a.points || b.gd - a.gd);

          groups.push({
            groupNameAr: rawChildren.length > 1 ? translateGroupNameAr(ch.name || '') : 'الترتيب العام',
            rows,
          });
        }
      }

      type RawLeader = {
        displayValue?: string;
        value?: number;
        athlete?: {
          id?: string;
          displayName?: string;
          shortName?: string;
          headshot?: { href?: string };
          team?: { displayName?: string; shortDisplayName?: string; logos?: Array<{ href?: string }> };
        };
      };

      const parseLeaders = (cat?: { leaders?: RawLeader[] }) =>
        (cat?.leaders || []).slice(0, 30).map((ld, idx) => {
          const mMatch = (ld.displayValue || '').match(/Matches:\s*(\d+)/i);
          const matchesPlayed = mMatch ? Number(mMatch[1]) : 0;
          return {
            rank: idx + 1,
            playerId: ld.athlete?.id || `pl_${idx}`,
            playerNameAr: transliterateTextToArabic(ld.athlete?.displayName || ld.athlete?.shortName || 'لاعب'),
            rawNameEn: ld.athlete?.displayName || ld.athlete?.shortName || null,
            teamNameAr: translateClubName(ld.athlete?.team?.displayName || ld.athlete?.team?.shortDisplayName || ''),
            teamLogo: ld.athlete?.team?.logos?.[0]?.href ? ld.athlete.team.logos[0].href.replace(/^http:\/\//i, 'https://') : null,
            headshot: ld.athlete?.headshot?.href ? ld.athlete.headshot.href.replace(/^http:\/\//i, 'https://') : null,
            matchesPlayed,
            value: Number(ld.value || 0),
          };
        });

      let scorers: ReturnType<typeof parseLeaders> = [];
      let assists: ReturnType<typeof parseLeaders> = [];
      if (statsRes && statsRes.ok) {
        const statsJson = (await statsRes.json()) as {
          stats?: Array<{ name?: string; leaders?: RawLeader[] }>;
        };
        const goalsCat = statsJson.stats?.find((s) => s.name === 'goalsLeaders') || statsJson.stats?.[0];
        const assistsCat = statsJson.stats?.find((s) => s.name === 'assistsLeaders') || statsJson.stats?.[1];
        scorers = parseLeaders(goalsCat);
        assists = parseLeaders(assistsCat);

        // ESPN /statistics almost never returns player headshots -> batch-fill real faces AND real official Arabic player/team names!
        const leaderMissingNames = [...scorers, ...assists]
          .filter((pl) => !pl.headshot && pl.rawNameEn)
          .map((pl) => pl.rawNameEn!);
        const leaderAllNames = [...scorers, ...assists]
          .map((pl) => pl.rawNameEn)
          .filter((n): n is string => Boolean(n));
        const [faceMap, leaderArMap] = await Promise.all([
          leaderMissingNames.length > 0 ? resolvePlayerFacesBatch(leaderMissingNames) : Promise.resolve(new Map<string, string>()),
          leaderAllNames.length > 0 ? resolveArabicNamesBatch(leaderAllNames, 'player') : Promise.resolve(new Map<string, string>()),
        ]);
        scorers = scorers.map((pl) => ({
          ...pl,
          playerNameAr: (pl.rawNameEn && leaderArMap.get(pl.rawNameEn.toLowerCase())) || pl.playerNameAr,
          headshot: pl.headshot || (pl.rawNameEn ? faceMap.get(pl.rawNameEn.toLowerCase()) || null : null),
        }));
        assists = assists.map((pl) => ({
          ...pl,
          playerNameAr: (pl.rawNameEn && leaderArMap.get(pl.rawNameEn.toLowerCase())) || pl.playerNameAr,
          headshot: pl.headshot || (pl.rawNameEn ? faceMap.get(pl.rawNameEn.toLowerCase()) || null : null),
        }));
      }

      // Also resolve official Arabic names for any standings rows not yet in CLUB_NAME_AR
      const unknownStandingsNames = new Set<string>();
      for (const g of groups) {
        for (const r of g.rows) {
          const raw = (r as { teamNameEn?: string | null }).teamNameEn;
          if (raw && !lookupKnownClubAr(raw)) unknownStandingsNames.add(raw);
        }
      }
      if (unknownStandingsNames.size > 0) {
        const stArMap = await resolveArabicNamesBatch(Array.from(unknownStandingsNames), 'team');
        for (const g of groups) {
          for (const r of g.rows) {
            const raw = (r as { teamNameEn?: string | null }).teamNameEn;
            const realAr = raw ? stArMap.get(raw.toLowerCase()) : undefined;
            if (realAr) r.teamNameAr = realAr;
          }
        }
      }

      res.json({
        ok: true,
        league: leagueInfo,
        hasGroups: groups.length > 1,
        groups,
        scorers,
        assists,
        matches,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'تعذر جلب جدول الترتيب والهدافين حالياً' });
    }
  });

  function stripHtmlTags(raw: string): string {
    return decodeHtmlEntities(raw.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  }

  function extractCleanTextFromHtml(html: string): string {
    let cleaned = html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '\n')
      .replace(/<(br|hr)\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|section|article|header|footer|aside|main|li|tr|h[1-6]|blockquote|pre)>/gi, '\n')
      .replace(/<(h[1-6]|li|tr)\b[^>]*>/gi, '\n');
    cleaned = cleaned.replace(/<[^>]+>/g, ' ');
    cleaned = decodeHtmlEntities(cleaned);
    const lines = cleaned
      .split('\n')
      .map((l) => l.replace(/[ \t\f\v]+/g, ' ').trim())
      .filter((l) => l.length > 0);
    return lines.join('\n').slice(0, 250_000);
  }

  interface AnalyzedResource {
    text: string;
    url: string;
    kind: 'file' | 'media' | 'image' | 'code' | 'page';
    ext: string;
  }

  interface WebsiteAnalysisResult {
    kind: 'WEBPAGE' | 'WEB_TOOL' | 'VIDEO' | 'AUDIO' | 'IMAGE' | 'DOCUMENT' | 'APP_APK' | 'CODE_DATA';
    kindLabelAr: string;
    domain: string;
    language: string;
    description: string;
    detectedTools: string[];
    headings: string[];
    wordCount: number;
    charCount: number;
    headingsCount: number;
    paragraphsCount: number;
    linksCount: number;
    imagesCount: number;
    scriptsCount: number;
    formsCount: number;
    tablesCount: number;
    downloadableCount: number;
    htmlBytes: number;
    extractedText: string;
    textPreview: string;
    downloadableResources: AnalyzedResource[];
  }

  function analyzeHtmlDocument(
    html: string,
    finalUrl: string,
    htmlBytes: number
  ): WebsiteAnalysisResult {
    const urlObj = new URL(finalUrl);
    const lowerHtml = html.toLowerCase();

    const description =
      extractMetaContent(html, ['description', 'og:description', 'twitter:description']) || '';

    const langMatch = html.match(/<html\b[^>]*\blang=["']([^"']{2,15})["']/i);
    const extractedText = extractCleanTextFromHtml(html);
    const arabicChars = (extractedText.match(/[\u0600-\u06FF]/g) || []).length;
    const latinChars = (extractedText.match(/[A-Za-z]/g) || []).length;
    const language = langMatch?.[1] || (arabicChars >= latinChars ? 'ar' : 'en');

    const headings: string[] = [];
    const hRegex = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
    let hm: RegExpExecArray | null;
    while ((hm = hRegex.exec(html)) !== null && headings.length < 30) {
      const txt = stripHtmlTags(hm[2]);
      if (txt.length > 1) headings.push(txt.slice(0, 140));
    }

    const paragraphsCount = (html.match(/<p\b/gi) || []).length;
    const imagesCount = (html.match(/<img\b/gi) || []).length;
    const scriptsCount = (html.match(/<script\b/gi) || []).length;
    const formsCount = (html.match(/<form\b/gi) || []).length;
    const tablesCount = (html.match(/<table\b/gi) || []).length;

    const detectedTools: string[] = [];
    if (lowerHtml.includes('__next_data__') || lowerHtml.includes('/_next/')) detectedTools.push('Next.js');
    if (lowerHtml.includes('data-reactroot') || lowerHtml.includes('react-dom') || lowerHtml.includes('__react')) {
      detectedTools.push('React');
    }
    if (lowerHtml.includes('__nuxt') || lowerHtml.includes('data-v-')) detectedTools.push('Vue.js');
    if (lowerHtml.includes('ng-version') || lowerHtml.includes('ng-app')) detectedTools.push('Angular');
    if (lowerHtml.includes('wp-content') || lowerHtml.includes('wp-includes')) detectedTools.push('WordPress');
    if (lowerHtml.includes('tailwind')) detectedTools.push('Tailwind CSS');
    if (lowerHtml.includes('bootstrap')) detectedTools.push('Bootstrap');
    if (/<video\b/i.test(html)) detectedTools.push('مشغل فيديو HTML5');
    if (/<audio\b/i.test(html)) detectedTools.push('مشغل صوت HTML5');
    if (/<canvas\b/i.test(html)) detectedTools.push('رسوميات Canvas / WebGL');
    if (formsCount > 0) detectedTools.push(`نماذج إدخال (${formsCount})`);
    if (tablesCount > 0) detectedTools.push(`جداول بيانات (${tablesCount})`);
    if (lowerHtml.includes('application/ld+json')) detectedTools.push('بيانات منظمة JSON-LD');
    if (lowerHtml.includes('rel="manifest"') || lowerHtml.includes("rel='manifest'")) {
      detectedTools.push('تطبيق ويب PWA');
    }
    if (/<pre\b|<code\b/i.test(html)) detectedTools.push('مقاطع كود برمجية');
    if (lowerHtml.includes('application/rss+xml') || lowerHtml.includes('application/atom+xml')) {
      detectedTools.push('خلاصة RSS / Atom');
    }
    if (detectedTools.length === 0) {
      detectedTools.push('صفحة HTML قياسية');
    }

    const seenUrls = new Set<string>();
    const allLinks: AnalyzedResource[] = [];
    const downloadableResources: AnalyzedResource[] = [];

    const classifyResource = (
      absUrl: string,
      label: string
    ): AnalyzedResource => {
      const cleanPath = absUrl.split('?')[0].split('#')[0].toLowerCase();
      const extMatch = cleanPath.match(/\.([a-z0-9]{2,5})$/);
      const ext = extMatch ? extMatch[1] : '';
      let kind: AnalyzedResource['kind'] = 'page';
      if (/^(mp4|webm|mkv|mov|m4v|m3u8|mp3|m4a|wav|aac|flac|ogg|opus)$/.test(ext)) {
        kind = 'media';
      } else if (/^(jpg|jpeg|png|webp|gif|tiff|svg|bmp)$/.test(ext)) {
        kind = 'image';
      } else if (/^(js|ts|css|json|xml|yaml|yml|py|sql|md|csv)$/.test(ext)) {
        kind = 'code';
      } else if (/^(pdf|doc|docx|txt|rtf|odt|epub|mobi|zip|rar|7z|apk|xapk|apks|aab|ipa)$/.test(ext)) {
        kind = 'file';
      }
      return {
        text: (label || absUrl.split('/').pop() || absUrl).slice(0, 120),
        url: absUrl,
        kind,
        ext: ext.toUpperCase(),
      };
    };

    const pushCandidate = (rawHref: string | undefined, label: string, forceInclude = false) => {
      if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:') || rawHref.startsWith('#')) {
        return;
      }
      const abs = resolveSafeHttpUrl(decodeHtmlEntities(rawHref.trim()), finalUrl);
      if (!abs || seenUrls.has(abs)) return;
      seenUrls.add(abs);
      const item = classifyResource(abs, label);
      allLinks.push(item);
      if ((item.kind !== 'page' || forceInclude) && downloadableResources.length < 80) {
        downloadableResources.push(item);
      }
    };

    const mediaSrcRegex = /<(?:video|audio|source)\b[^>]*\bsrc=["']([^"']{1,1200})["'][^>]*>/gi;
    let mm: RegExpExecArray | null;
    while ((mm = mediaSrcRegex.exec(html)) !== null && downloadableResources.length < 80) {
      pushCandidate(mm[1], 'ملف وسائط مضمن', true);
    }

    const posterRegex = /<video\b[^>]*\bposter=["']([^"']{1,1200})["'][^>]*>/gi;
    let pm: RegExpExecArray | null;
    while ((pm = posterRegex.exec(html)) !== null && downloadableResources.length < 80) {
      pushCandidate(pm[1], 'غلاف فيديو', true);
    }

    const imgTagRegex = /<img\b[^>]*?(?:\b(?:data-src|data-lazy-src|src)=["']([^"']{1,1200})["'])[^>]*>/gi;
    let im: RegExpExecArray | null;
    while ((im = imgTagRegex.exec(html)) !== null && downloadableResources.length < 80) {
      const rawSrc = im[1];
      if (!rawSrc || /^data:/i.test(rawSrc) || /(?:1x1|pixel|spacer|blank\.gif|tracking)/i.test(rawSrc)) {
        continue;
      }
      const altMatch = im[0].match(/\balt=["']([^"']{1,120})["']/i);
      const label = altMatch?.[1]?.trim() || 'صورة من الموقع';
      const abs = resolveSafeHttpUrl(decodeHtmlEntities(rawSrc.trim()), finalUrl);
      if (!abs || seenUrls.has(abs)) continue;
      seenUrls.add(abs);
      const cleanPath = abs.split('?')[0].split('#')[0].toLowerCase();
      const extMatch = cleanPath.match(/\.([a-z0-9]{2,5})$/);
      const imgItem: AnalyzedResource = {
        text: label,
        url: abs,
        kind: 'image',
        ext: (extMatch?.[1] || 'IMG').toUpperCase(),
      };
      allLinks.push(imgItem);
      downloadableResources.push(imgItem);
    }

    const aRegex = /<a\b[^>]*\bhref=["']([^"']{1,1200})["'][^>]*>([\s\S]*?)<\/a>/gi;
    let am: RegExpExecArray | null;
    while ((am = aRegex.exec(html)) !== null && allLinks.length < 180) {
      pushCandidate(am[1], stripHtmlTags(am[2]));
    }

    const words = extractedText ? extractedText.split(/\s+/).filter(Boolean) : [];
    const isWebTool =
      formsCount > 0 ||
      /<canvas\b/i.test(html) ||
      scriptsCount >= 6 ||
      /tool|calc|convert|editor|generator|app|github|gitlab|codepen/i.test(urlObj.hostname + urlObj.pathname);

    return {
      kind: isWebTool ? 'WEB_TOOL' : 'WEBPAGE',
      kindLabelAr: isWebTool ? 'أداة أو تطبيق ويب تفاعلي' : 'موقع وصفحة ويب',
      domain: urlObj.hostname,
      language,
      description: description.slice(0, 320),
      detectedTools,
      headings,
      wordCount: words.length,
      charCount: extractedText.length,
      headingsCount: headings.length,
      paragraphsCount,
      linksCount: allLinks.length,
      imagesCount,
      scriptsCount,
      formsCount,
      tablesCount,
      downloadableCount: downloadableResources.length,
      htmlBytes,
      extractedText,
      textPreview: extractedText.slice(0, 1800),
      downloadableResources: downloadableResources.length > 0 ? downloadableResources : allLinks.slice(0, 20),
    };
  }

  function escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function escapeRtfUnicode(str: string): string {
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (str[i] === '\n') {
        out += '\\par\n';
      } else if (str[i] === '\\' || str[i] === '{' || str[i] === '}') {
        out += `\\${str[i]}`;
      } else if (code < 128) {
        out += str[i];
      } else {
        const signed = code > 32767 ? code - 65536 : code;
        out += `\\u${signed}?`;
      }
    }
    return out;
  }

  app.post('/api/media-inspect', async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ ok: false, error: 'يرجى إدخال رابط صالح أولاً' });
      return;
    }

    try {
      const { response, finalUrl } = await safeFetchExternal(rawUrl, {
        timeoutMs: 12000,
        headers: {
          Accept: 'text/html,application/xhtml+xml,video/*,audio/*,image/*,*/*;q=0.8',
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
      });

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const contentLength = Number(response.headers.get('content-length') || '0');
      const finalUrlObj = new URL(finalUrl);
      const pathTail = decodeURIComponent(finalUrlObj.pathname.split('/').pop() || '');
      const lowerPath = finalUrlObj.pathname.toLowerCase();

      const isAppExt = /\.(apk|xapk|apks|aab|ipa)$/i.test(lowerPath);
      const isAudioExt = /\.(mp3|m4a|wav|ogg|aac|flac|opus)$/i.test(lowerPath);
      const isImageExt = /\.(jpg|jpeg|png|webp|gif|tiff|tif|svg|bmp|heic)$/i.test(lowerPath);
      const isCodeDataExt = /\.(json|xml|csv|md|js|ts|css|py|sql|yaml|yml)$/i.test(lowerPath);
      const isDocExt = /\.(pdf|txt|doc|docx|rtf|odt|epub|mobi|zip|rar)$/i.test(lowerPath);
      const isVideoExt = /\.(mp4|webm|mkv|mov|m4v|avi)$/i.test(lowerPath);

      const isDirectMedia =
        contentType.startsWith('video/') ||
        contentType.startsWith('audio/') ||
        contentType.startsWith('image/') ||
        contentType === 'application/pdf' ||
        contentType === 'text/plain' ||
        contentType === 'text/csv' ||
        contentType === 'application/json' ||
        contentType === 'application/xml' ||
        contentType === 'text/xml' ||
        contentType === 'application/javascript' ||
        contentType === 'text/css' ||
        contentType === 'application/msword' ||
        contentType.includes('officedocument') ||
        contentType === 'application/epub+zip' ||
        contentType === 'application/vnd.android.package-archive' ||
        contentType === 'application/octet-stream' ||
        isVideoExt ||
        isAudioExt ||
        isImageExt ||
        isDocExt ||
        isCodeDataExt ||
        isAppExt;

      const extMatch = lowerPath.match(/\.([a-z0-9]{1,8})$/i);
      const rawExt = extMatch ? extMatch[1].toUpperCase() : '';
      const protocolLabel = finalUrlObj.protocol === 'https:' ? 'HTTPS' : 'HTTP';

      if (isDirectMedia && !contentType.includes('text/html')) {
        await response.body?.cancel().catch(() => {});

        let directGroup: 'website' | 'video' | 'audio' | 'image' | 'document' | 'app' = 'document';
        let directFormatId = 'doc_pdf';
        let kindLabelAr = 'مستند / ملف مباشر';

        if (contentType.startsWith('video/') || isVideoExt) {
          directGroup = 'video';
          directFormatId =
            /\.(webm|mkv)$/i.test(lowerPath) || contentType.includes('webm') || contentType.includes('matroska')
              ? 'webm_orig'
              : 'mp4_1080';
          kindLabelAr = 'فيديو مباشر';
        } else if (contentType.startsWith('audio/') || isAudioExt) {
          directGroup = 'audio';
          directFormatId =
            lowerPath.endsWith('.flac') || contentType.includes('flac')
              ? 'audio_flac'
              : lowerPath.endsWith('.wav') || contentType.includes('wav')
                ? 'audio_wav'
                : /\.(aac|m4a)$/i.test(lowerPath) || contentType.includes('aac') || contentType.includes('mp4')
                  ? 'audio_aac'
                  : 'mp3_320';
          kindLabelAr = 'ملف صوتي مباشر';
        } else if (contentType.startsWith('image/') || isImageExt) {
          directGroup = 'image';
          directFormatId =
            lowerPath.endsWith('.png') || contentType.includes('png')
              ? 'img_png'
              : /\.(tiff|tif)$/i.test(lowerPath) || contentType.includes('tiff')
                ? 'img_tiff'
                : lowerPath.endsWith('.gif') || contentType.includes('gif')
                  ? 'img_gif'
                  : lowerPath.endsWith('.webp') || contentType.includes('webp')
                    ? 'img_webp'
                    : lowerPath.endsWith('.svg') || contentType.includes('svg')
                      ? 'img_raw'
                      : 'img_jpeg';
          kindLabelAr = 'صورة مباشرة';
        } else if (contentType === 'application/vnd.android.package-archive' || isAppExt) {
          directGroup = 'app';
          directFormatId = lowerPath.endsWith('.ipa')
            ? 'app_ipa'
            : lowerPath.endsWith('.xapk')
              ? 'app_xapk'
              : lowerPath.endsWith('.apks')
                ? 'app_apks'
                : lowerPath.endsWith('.aab')
                  ? 'app_aab'
                  : 'app_apk';
          kindLabelAr = lowerPath.endsWith('.ipa') ? 'حزمة تطبيق آيفون (IPA)' : 'حزمة تطبيق أندرويد';
        } else if (isCodeDataExt) {
          directGroup = 'website';
          directFormatId = lowerPath.endsWith('.json')
            ? 'web_json'
            : lowerPath.endsWith('.csv')
              ? 'web_csv'
              : lowerPath.endsWith('.xml')
                ? 'web_xml'
                : lowerPath.endsWith('.md')
                  ? 'web_md'
                  : 'web_txt';
          kindLabelAr = 'ملف بيانات / نص';
        } else if (isDocExt) {
          directGroup = 'document';
          directFormatId = lowerPath.endsWith('.pdf') || contentType === 'application/pdf'
            ? 'doc_pdf'
            : /\.(doc|docx)$/i.test(lowerPath)
              ? 'doc_docx'
              : lowerPath.endsWith('.txt')
                ? 'doc_txt'
                : lowerPath.endsWith('.rtf')
                  ? 'doc_rtf'
                  : lowerPath.endsWith('.odt')
                    ? 'doc_odt'
                    : /\.(epub|mobi)$/i.test(lowerPath)
                      ? 'doc_epub'
                      : 'doc_zip';
          kindLabelAr = 'مستند / أرشيف مباشر';
        }

        const directTitle = sanitizeFileName(pathTail || finalUrlObj.hostname, finalUrlObj.hostname);
        const directThumb = directGroup === 'image' ? finalUrl : null;

        res.json({
          ok: true,
          sourceUrl: finalUrl,
          title: directTitle,
          thumbnailUrl: directThumb,
          directDownloadUrl: finalUrl,
          isDirectMedia: true,
          isWebPage: false,
          contentType: contentType || 'application/octet-stream',
          contentLength: contentLength || 0,
          detectedGroup: directGroup,
          defaultFormatId: directFormatId,
          linkInfo: {
            kindLabelAr,
            domain: finalUrlObj.hostname,
            protocol: protocolLabel,
            extension: rawExt || (contentType.split('/')[1]?.split(';')[0]?.toUpperCase() || ''),
            contentType: contentType || 'application/octet-stream',
            contentLength: contentLength || 0,
            isDirectLink: true,
            path: finalUrlObj.pathname || '/',
            hasQuery: Boolean(finalUrlObj.search),
            description: '',
          },
        });
        return;
      }

      // Lightweight media-tag & link metadata extraction only (no website structure/tools scraping)
      const html = await readLimitedText(response, MAX_INSPECT_HTML_BYTES);
      const htmlBytes = Buffer.byteLength(html, 'utf8');

      let title =
        extractMetaContent(html, ['og:title', 'twitter:title']) ||
        extractHtmlTitle(html) ||
        pathTail ||
        finalUrlObj.hostname;
      const metaDesc = extractMetaContent(html, ['og:description', 'twitter:description', 'description']) || '';
      let thumbnailUrl = resolveSafeHttpUrl(
        extractMetaContent(html, ['og:image', 'og:image:secure_url', 'twitter:image', 'twitter:image:src']),
        finalUrl
      );
      const ogAudio = extractMetaContent(html, ['og:audio:secure_url', 'og:audio:url', 'og:audio']);
      const ogVideo = extractMetaContent(html, ['og:video:secure_url', 'og:video:url', 'og:video']);
      const rawMediaCandidate = ogVideo || ogAudio || extractMediaTagSrc(html);
      let directDownloadUrl = resolveSafeHttpUrl(rawMediaCandidate, finalUrl);
      if (directDownloadUrl) {
        try {
          await validateSafeExternalUrl(directDownloadUrl);
        } catch {
          directDownloadUrl = null;
        }
      }

      const ytId = extractYouTubeVideoId(finalUrlObj);
      if (ytId) {
        if (!thumbnailUrl) {
          thumbnailUrl = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
        }
        try {
          const oembedTarget = `https://www.youtube.com/oembed?url=${encodeURIComponent(finalUrl)}&format=json`;
          const oembedRes = await safeFetchExternal(oembedTarget, { timeoutMs: 6000 });
          if (oembedRes.response.ok) {
            const data = (await oembedRes.response.json()) as { title?: string; thumbnail_url?: string };
            if (typeof data.title === 'string' && data.title.trim()) {
              title = data.title.trim();
            }
            if (typeof data.thumbnail_url === 'string') {
              const safeThumb = resolveSafeHttpUrl(data.thumbnail_url, finalUrl);
              if (safeThumb) thumbnailUrl = safeThumb;
            }
          } else {
            await oembedRes.response.body?.cancel().catch(() => {});
          }
        } catch {
          // keep metadata fallback
        }
      }

      if (thumbnailUrl) {
        try {
          await validateSafeExternalUrl(thumbnailUrl);
        } catch {
          thumbnailUrl = null;
        }
      }

      const host = finalUrlObj.hostname.toLowerCase();
      const lowerFullPath = finalUrlObj.pathname.toLowerCase();
      const candPath = (directDownloadUrl || '').split('?')[0].toLowerCase();
      const candExtMatch = candPath.match(/\.([a-z0-9]{1,8})$/i);
      const mediaExt = candExtMatch ? candExtMatch[1].toUpperCase() : rawExt;

      const isFacebookHost = /\b(facebook\.com|fb\.watch|fb\.com)\b/i.test(host);
      const isFacebookVideoPath =
        isFacebookHost &&
        (/\bfb\.watch\b/i.test(host) ||
          /\/(share\/v|share\/r|reel|reels|watch|videos?)\b/.test(lowerFullPath) ||
          finalUrlObj.searchParams.has('v'));
      const isFacebookPostPath =
        isFacebookHost &&
        !isFacebookVideoPath &&
        /\/(share\/p|posts|permalink|story\.php)\b/.test(lowerFullPath);
      const isFacebookPhotoPath =
        isFacebookHost &&
        /\/(photo|photos)\b/.test(lowerFullPath);
      const isOtherVideoHost = /\b(youtube|youtu\.be|tiktok|vimeo|dailymotion|twitch|instagram)\b/i.test(host);

      let detectedGroup: 'website' | 'video' | 'audio' | 'image' | 'document' | 'app' = 'website';
      let defaultFormatId = 'web_txt';
      let kindLabelAr = 'رابط ويب / صفحة';

      if (
        ytId ||
        ogVideo ||
        isFacebookVideoPath ||
        (!isFacebookHost && isOtherVideoHost) ||
        /\.(mp4|webm|mkv|mov|m4v|m3u8)$/.test(candPath)
      ) {
        detectedGroup = 'video';
        defaultFormatId = 'mp4_1080';
        kindLabelAr = ytId
          ? 'رابط فيديو YouTube'
          : isFacebookVideoPath
            ? /\/(share\/r|reel|reels)\b/.test(lowerFullPath)
              ? 'رابط ريلز فيسبوك'
              : 'رابط فيديو فيسبوك'
            : 'رابط فيديو';
      } else if (isFacebookPhotoPath) {
        detectedGroup = 'image';
        defaultFormatId = 'img_jpeg';
        kindLabelAr = 'رابط صورة فيسبوك';
      } else if (isFacebookPostPath) {
        detectedGroup = 'website';
        defaultFormatId = 'web_txt';
        kindLabelAr = 'منشور فيسبوك (Post)';
      } else if (
        (!ogVideo && ogAudio) ||
        /\b(soundcloud|anghami|spotify|audiomack)\b/i.test(host) ||
        /\.(mp3|m4a|wav|aac|flac|ogg|opus)$/.test(candPath)
      ) {
        detectedGroup = 'audio';
        defaultFormatId = 'mp3_320';
        kindLabelAr = 'رابط صوتي';
      } else if (/\.(jpg|jpeg|png|webp|gif|svg|bmp|avif)$/i.test(candPath)) {
        detectedGroup = 'image';
        defaultFormatId = 'img_jpeg';
        kindLabelAr = 'رابط صورة';
      } else if (/\.(apk|xapk|apks|aab|ipa)$/.test(candPath) || /(apkmirror|apkpure|uptodown|apkcombo)/.test(host)) {
        detectedGroup = 'app';
        defaultFormatId = candPath.endsWith('.ipa') ? 'app_ipa' : 'app_apk';
        kindLabelAr = 'رابط حزمة تطبيق';
      } else {
        detectedGroup = 'website';
        defaultFormatId = 'web_txt';
        kindLabelAr = isFacebookHost ? 'رابط فيسبوك' : 'رابط صفحة ويب';
      }

      const isBlockedFbPage =
        isFacebookHost &&
        !directDownloadUrl &&
        !thumbnailUrl &&
        (!title || /^error\s*facebook$/i.test(title.trim()) || /^log\s*in/i.test(title.trim()) || htmlBytes < 3000);

      const finalDesc = isBlockedFbPage
        ? 'فيسبوك يمنع قراءة تفاصيل أو وسائط هذا الرابط تلقائياً بدون تسجيل دخول، لذا لم يتوفر ملف مباشر أو معاينة.'
        : metaDesc.slice(0, 280);

      res.json({
        ok: true,
        sourceUrl: finalUrl,
        title: isBlockedFbPage
          ? isFacebookPostPath
            ? 'منشور فيسبوك (محمي بتسجيل الدخول)'
            : 'رابط فيسبوك (محمي بتسجيل الدخول)'
          : sanitizeFileName(title, finalUrlObj.hostname),
        thumbnailUrl,
        directDownloadUrl,
        isDirectMedia: Boolean(directDownloadUrl),
        isWebPage: true,
        contentType: contentType || 'text/html',
        contentLength: contentLength || htmlBytes,
        detectedGroup,
        defaultFormatId,
        linkInfo: {
          kindLabelAr,
          domain: finalUrlObj.hostname,
          protocol: protocolLabel,
          extension: mediaExt || '',
          contentType: contentType || 'text/html',
          contentLength: contentLength || 0,
          isDirectLink: Boolean(directDownloadUrl),
          path: finalUrlObj.pathname || '/',
          hasQuery: Boolean(finalUrlObj.search),
          description: finalDesc,
        },
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'FETCH_FAILED';
      const status =
        code === 'INVALID_URL' ||
        code === 'UNSUPPORTED_SCHEME' ||
        code === 'BLOCKED_HOST' ||
        code === 'BLOCKED_IP' ||
        code === 'CREDENTIALS_NOT_ALLOWED'
          ? 400
          : 502;
      const friendlyMessage =
        status === 400
          ? 'الرابط غير صالح أو يشير إلى عنوان غير مسموح به'
          : 'تعذر الوصول إلى الرابط في الوقت الحالي، تأكد من صحته واتصالك';
      res.status(status).json({ ok: false, error: friendlyMessage });
    }
  });

  app.get('/api/website-export', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const format = (typeof req.query.format === 'string' ? req.query.format.trim().toLowerCase() : 'txt') || 'txt';
    const requestedName = typeof req.query.filename === 'string' ? req.query.filename.trim() : '';

    if (!rawUrl) {
      res.status(400).json({ ok: false, error: 'Missing url parameter' });
      return;
    }

    try {
      const { response, finalUrl } = await safeFetchExternal(rawUrl, {
        timeoutMs: 18000,
        headers: {
          Accept: 'text/html,application/xhtml+xml,text/plain,application/json,application/xml,*/*;q=0.8',
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
      });

      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        res.status(response.status).json({ ok: false, error: `HTTP ${response.status}` });
        return;
      }

      const contentType = (response.headers.get('content-type') || 'text/html').toLowerCase();
      const rawBody = await readLimitedText(response, MAX_INSPECT_HTML_BYTES);
      const rawBytes = Buffer.byteLength(rawBody, 'utf8');
      const finalUrlObj = new URL(finalUrl);
      const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml+xml') || /<html|<body/i.test(rawBody);

      const analysis = isHtml
        ? analyzeHtmlDocument(rawBody, finalUrl, rawBytes)
        : {
            kind: 'CODE_DATA' as const,
            kindLabelAr: 'ملف نصي / بيانات',
            domain: finalUrlObj.hostname,
            language: 'auto',
            description: '',
            detectedTools: [contentType],
            headings: [],
            wordCount: rawBody.split(/\s+/).filter(Boolean).length,
            charCount: rawBody.length,
            headingsCount: 0,
            paragraphsCount: 0,
            linksCount: 0,
            imagesCount: 0,
            scriptsCount: 0,
            formsCount: 0,
            tablesCount: 0,
            downloadableCount: 0,
            htmlBytes: rawBytes,
            extractedText: rawBody,
            textPreview: rawBody.slice(0, 1800),
            downloadableResources: [],
          };

      const pageTitle =
        (isHtml
          ? extractMetaContent(rawBody, ['og:title', 'twitter:title']) || extractHtmlTitle(rawBody)
          : null) ||
        finalUrlObj.hostname;

      const safeBase = sanitizeFileName(
        requestedName ? requestedName.replace(/\.[a-z0-9]{2,5}$/i, '') : pageTitle,
        finalUrlObj.hostname
      );
      const nowIso = new Date().toISOString();

      let outContent = '';
      let outMime = 'text/plain; charset=utf-8';
      let outExt = 'txt';

      switch (format) {
        case 'html': {
          outExt = 'html';
          outMime = 'text/html; charset=utf-8';
          if (isHtml) {
            const baseTag = `<base href="${finalUrl.replace(/"/g, '&quot;')}">`;
            outContent = /<head\b[^>]*>/i.test(rawBody)
              ? rawBody.replace(/<head\b([^>]*)>/i, `<head$1>\n  ${baseTag}`)
              : `<!DOCTYPE html><html><head><meta charset="utf-8">${baseTag}</head><body>${rawBody}</body></html>`;
          } else {
            outContent = `<!DOCTYPE html><html lang="${analysis.language}"><head><meta charset="utf-8"><title>${escapeXml(pageTitle)}</title></head><body><pre>${escapeXml(rawBody)}</pre></body></html>`;
          }
          break;
        }
        case 'mhtml': {
          outExt = 'mhtml';
          outMime = 'multipart/related; charset=utf-8';
          const boundary = '----=_Themat_MHTML_Boundary';
          outContent =
            `From: <Saved by Themat>\r\nSubject: ${pageTitle}\r\nDate: ${new Date().toUTCString()}\r\nMIME-Version: 1.0\r\nContent-Type: multipart/related; type="text/html"; boundary="${boundary}"\r\n\r\n` +
            `--${boundary}\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Location: ${finalUrl}\r\n\r\n${rawBody}\r\n--${boundary}--\r\n`;
          break;
        }
        case 'md': {
          outExt = 'md';
          outMime = 'text/markdown; charset=utf-8';
          outContent = [
            `# ${pageTitle}`,
            '',
            `- **الرابط الأصلي:** ${finalUrl}`,
            `- **تاريخ التحليل والتنزيل:** ${nowIso}`,
            `- **النوع:** ${analysis.kindLabelAr}`,
            `- **الأدوات والتقنيات المكتشفة:** ${analysis.detectedTools.join('، ')}`,
            analysis.description ? `- **الوصف:** ${analysis.description}` : '',
            '',
            '---',
            '',
            '## المحتوى النصي المستخرج',
            '',
            analysis.extractedText,
            '',
            analysis.downloadableResources.length > 0 ? '## الروابط والعناصر المكتشفة' : '',
            ...analysis.downloadableResources.map(
              (r) => `- [${r.text}](${r.url})${r.ext ? ` (${r.ext})` : ''}`
            ),
          ]
            .filter(Boolean)
            .join('\n');
          break;
        }
        case 'json': {
          outExt = 'json';
          outMime = 'application/json; charset=utf-8';
          outContent = JSON.stringify(
            {
              ok: true,
              exportedAt: nowIso,
              url: finalUrl,
              title: pageTitle,
              analysis: {
                kind: analysis.kind,
                kindLabelAr: analysis.kindLabelAr,
                domain: analysis.domain,
                language: analysis.language,
                description: analysis.description,
                detectedTools: analysis.detectedTools,
                wordCount: analysis.wordCount,
                charCount: analysis.charCount,
                headingsCount: analysis.headingsCount,
                paragraphsCount: analysis.paragraphsCount,
                linksCount: analysis.linksCount,
                imagesCount: analysis.imagesCount,
                scriptsCount: analysis.scriptsCount,
                formsCount: analysis.formsCount,
                tablesCount: analysis.tablesCount,
                htmlBytes: analysis.htmlBytes,
              },
              headings: analysis.headings,
              text: analysis.extractedText,
              links: analysis.downloadableResources,
            },
            null,
            2
          );
          break;
        }
        case 'csv': {
          outExt = 'csv';
          outMime = 'text/csv; charset=utf-8';
          const csvEsc = (v: string) => `"${v.replace(/"/g, '""')}"`;
          const rows: string[] = [
            ['النوع', 'العنوان / الوصف', 'القيمة / الرابط', 'الامتداد'].map(csvEsc).join(','),
            ['معلومات الموقع', pageTitle, finalUrl, 'HTML'].map(csvEsc).join(','),
            ['تحليل الأداة', analysis.kindLabelAr, analysis.detectedTools.join(' | '), 'INFO'].map(csvEsc).join(','),
            ['إحصائيات', `الكلمات: ${analysis.wordCount}`, `الروابط: ${analysis.linksCount}`, 'STATS'].map(csvEsc).join(','),
            ...analysis.downloadableResources.map((r) =>
              [r.kind, r.text, r.url, r.ext || 'URL'].map(csvEsc).join(',')
            ),
          ];
          outContent = '\uFEFF' + rows.join('\n');
          break;
        }
        case 'xml': {
          outExt = 'xml';
          outMime = 'application/xml; charset=utf-8';
          outContent =
            `<?xml version="1.0" encoding="UTF-8"?>\n` +
            `<websiteExport url="${escapeXml(finalUrl)}" exportedAt="${escapeXml(nowIso)}">\n` +
            `  <title>${escapeXml(pageTitle)}</title>\n` +
            `  <kind>${escapeXml(analysis.kindLabelAr)}</kind>\n` +
            `  <description>${escapeXml(analysis.description)}</description>\n` +
            `  <detectedTools>\n${analysis.detectedTools.map((t) => `    <tool>${escapeXml(t)}</tool>`).join('\n')}\n  </detectedTools>\n` +
            `  <text>${escapeXml(analysis.extractedText)}</text>\n` +
            `  <links>\n${analysis.downloadableResources
              .map(
                (r) =>
                  `    <link kind="${escapeXml(r.kind)}" ext="${escapeXml(r.ext)}" url="${escapeXml(r.url)}">${escapeXml(r.text)}</link>`
              )
              .join('\n')}\n  </links>\n` +
            `</websiteExport>\n`;
          break;
        }
        case 'doc':
        case 'docx': {
          outExt = format === 'docx' ? 'doc' : 'doc';
          outMime = 'application/msword; charset=utf-8';
          const dir = analysis.language.startsWith('ar') ? 'rtl' : 'ltr';
          outContent =
            `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" dir="${dir}">` +
            `<head><meta charset="utf-8"><title>${escapeXml(pageTitle)}</title></head>` +
            `<body style="font-family: Arial, Tahoma, sans-serif; line-height: 1.7;">` +
            `<h1>${escapeXml(pageTitle)}</h1>` +
            `<p><strong>الرابط:</strong> ${escapeXml(finalUrl)}</p>` +
            `<p><strong>النوع:</strong> ${escapeXml(analysis.kindLabelAr)} | <strong>الأدوات:</strong> ${escapeXml(analysis.detectedTools.join('، '))}</p>` +
            `<hr/>` +
            analysis.extractedText
              .split('\n')
              .map((line) => `<p>${escapeXml(line)}</p>`)
              .join('\n') +
            `</body></html>`;
          break;
        }
        case 'rtf': {
          outExt = 'rtf';
          outMime = 'application/rtf; charset=utf-8';
          const headerText = `${pageTitle}\n${finalUrl}\nالأدوات المكتشفة: ${analysis.detectedTools.join('، ')}\n\n`;
          outContent = `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}\\fs24 ${escapeRtfUnicode(
            headerText + analysis.extractedText
          )}}`;
          break;
        }
        case 'txt':
        default: {
          outExt = 'txt';
          outMime = 'text/plain; charset=utf-8';
          const linksSection =
            analysis.downloadableResources.length > 0
              ? `\n\n==================== الروابط والعناصر المستخرجة (${analysis.downloadableResources.length}) ====================\n` +
                analysis.downloadableResources
                  .map((r, i) => `${i + 1}. [${r.ext || r.kind}] ${r.text}\n   ${r.url}`)
                  .join('\n')
              : '';
          outContent =
            '\uFEFF' +
            [
              `العنوان: ${pageTitle}`,
              `الرابط: ${finalUrl}`,
              `التاريخ: ${nowIso}`,
              `التصنيف: ${analysis.kindLabelAr}`,
              `الأدوات والتقنيات المكتشفة: ${analysis.detectedTools.join('، ')}`,
              `الإحصائيات: ${analysis.wordCount} كلمة | ${analysis.linksCount} رابط | ${analysis.imagesCount} صورة | ${analysis.scriptsCount} سكريبت`,
              analysis.description ? `الوصف: ${analysis.description}` : '',
              '============================================================',
              '',
              analysis.extractedText,
              linksSection,
            ]
              .filter((x) => x !== undefined)
              .join('\n');
          break;
        }
      }

      const finalFileName = `${safeBase}.${outExt}`.replace(/"/g, '');
      const asciiFallback = finalFileName.replace(/[^\x20-\x7E]/g, '_') || `website.${outExt}`;
      const forceDownload = req.query.download === '1';

      res.setHeader('Content-Type', outMime);
      res.setHeader(
        'Content-Disposition',
        `${forceDownload ? 'attachment' : 'inline'}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(finalFileName)}`
      );
      res.setHeader('X-Resolved-Filename', encodeURIComponent(finalFileName));
      res.send(outContent);
    } catch {
      res.status(502).json({ ok: false, error: 'تعذر تحليل وتصدير الموقع المطلوب' });
    }
  });

  app.get('/api/browser-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const isDesktop = req.query.desktop === '1' || req.query.desktop === 'true';
    const isReader = req.query.reader === '1' || req.query.reader === 'true';
    if (!rawUrl) {
      res.status(400).send('Missing url');
      return;
    }

    const ua = isDesktop
      ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      : 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

    try {
      const { response, finalUrl } = await safeFetchExternal(rawUrl, {
        timeoutMs: 15000,
        headers: {
          'User-Agent': ua,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/*,*/*;q=0.8',
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
      });

      const contentType = (response.headers.get('content-type') || 'text/html').toLowerCase();
      res.removeHeader('X-Frame-Options');
      res.setHeader('Cache-Control', 'no-store');

      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
        if (
          contentType.startsWith('text/') ||
          contentType.includes('json') ||
          contentType.includes('xml')
        ) {
          const text = await readLimitedText(response, MAX_INSPECT_HTML_BYTES);
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.send(`<!DOCTYPE html><html dir="auto"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeXml(
            finalUrl
          )}</title><style>body{margin:0;padding:16px;background:#0a0b0f;color:#e2e8f0;font-family:monospace;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-word;}</style></head><body>${escapeXml(
            text
          )}<script>window.parent.postMessage({type:'THEMAT_BROWSER_META',title:${JSON.stringify(
            new URL(finalUrl).hostname
          )},url:${JSON.stringify(finalUrl)}},'*');</script></body></html>`);
          return;
        }

        const buf = Buffer.from(await response.arrayBuffer());
        res.setHeader('Content-Type', contentType);
        res.send(buf);
        return;
      }

      let html = await readLimitedText(response, 2 * 1024 * 1024);

      if (isReader) {
        const titleText = extractHtmlTitle(html) || new URL(finalUrl).hostname;
        const bodyClean = extractCleanTextFromHtml(html);
        const blocks = bodyClean
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l.length > 0)
          .slice(0, 400);
        const blocksHtml = blocks
          .map((line) =>
            line.length <= 95 && !/[.،,؛!؟]$/.test(line)
              ? `<h2>${escapeXml(line)}</h2>`
              : `<p>${escapeXml(line)}</p>`
          )
          .join('\n');
        const safeHost = escapeXml(new URL(finalUrl).hostname.replace(/^www\./, ''));
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(`<!DOCTYPE html><html dir="auto"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeXml(
          titleText
        )}</title><style>
          body{margin:0;padding:28px 20px 64px;background:#1A1B1E;color:#E8EAED;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.9;font-size:17px;}
          article{max-width:740px;margin:0 auto;}
          .meta{font-size:13px;color:#9AA0A6;margin-bottom:12px;letter-spacing:.2px;}
          h1{font-size:26px;line-height:1.4;margin:0 0 22px;color:#FFFFFF;font-weight:800;}
          h2{font-size:19px;margin:24px 0 8px;color:#A8C7FA;font-weight:700;}
          p{margin:0 0 16px;color:#DADCE0;}
        </style></head><body><article><div class="meta">وضع القراءة · ${safeHost}</div><h1>${escapeXml(
          titleText
        )}</h1>${blocksHtml || '<p>لا يوجد نص كافٍ لعرضه في وضع القراءة.</p>'}</article>
        <script>
          window.parent.postMessage({type:'THEMAT_BROWSER_META',title:${JSON.stringify(titleText)},url:${JSON.stringify(finalUrl)}},'*');
          window.addEventListener('message', function(ev){
            var d = ev.data;
            if (!d || d.type !== 'THEMAT_BROWSER_FIND') return;
            var q = (d.query || '').trim();
            if (!q) { try { window.getSelection().removeAllRanges(); } catch(e){} window.parent.postMessage({type:'THEMAT_BROWSER_FIND_RESULT',found:false,count:0},'*'); return; }
            try {
              var ok = window.find(q, false, d.dir === 'prev', true, false, false, false);
              var text = document.body.innerText || '';
              var escaped = q.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
              var m = text.match(new RegExp(escaped, 'gi'));
              window.parent.postMessage({type:'THEMAT_BROWSER_FIND_RESULT',found:Boolean(ok),count:m?m.length:0},'*');
            } catch(e){}
          });
        </script></body></html>`);
        return;
      }

      html = html
        .replace(/<meta\b[^>]*http-equiv=["'](?:content-security-policy|x-frame-options)["'][^>]*>/gi, '')
        .replace(/<base\b[^>]*>/gi, '');

      if (isDesktop) {
        html = html.replace(/<meta\b[^>]*name=["']viewport["'][^>]*>/gi, '');
      }

      const safeHref = finalUrl.replace(/"/g, '&quot;');
      const desktopMeta = isDesktop ? `<meta name="viewport" content="width=1280, initial-scale=0.6">` : '';
      const baseTag = `<base href="${safeHref}" target="_self">\n${desktopMeta}`;

      const bridgeScript = `
<script>
(function() {
  var currentPageUrl = ${JSON.stringify(finalUrl)};
  function sendNav(u) {
    try {
      var abs = new URL(u, currentPageUrl).toString();
      if (/^https?:\\/\\//i.test(abs)) {
        window.parent.postMessage({ type: 'THEMAT_BROWSER_NAV', url: abs }, '*');
      }
    } catch (e) {}
  }
  try {
    window.open = function(u) { if (u) sendNav(String(u)); return null; };
  } catch (e) {}
  document.addEventListener('click', function(ev) {
    var el = ev.target;
    while (el && el.tagName !== 'A') el = el.parentElement;
    if (!el) return;
    var href = el.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    ev.preventDefault();
    sendNav(href);
  }, true);
  document.addEventListener('submit', function(ev) {
    var form = ev.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'get').toLowerCase();
    if (method === 'get') {
      ev.preventDefault();
      try {
        var action = form.getAttribute('action') || currentPageUrl;
        var u = new URL(action, currentPageUrl);
        var fd = new FormData(form);
        fd.forEach(function(val, key) { u.searchParams.set(key, String(val)); });
        sendNav(u.toString());
      } catch (e) {}
    }
  }, true);
  window.addEventListener('message', function(ev) {
    var d = ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'THEMAT_BROWSER_FIND') {
      var q = (d.query || '').trim();
      if (!q) {
        try { window.getSelection().removeAllRanges(); } catch (e) {}
        window.parent.postMessage({ type: 'THEMAT_BROWSER_FIND_RESULT', found: false, count: 0 }, '*');
        return;
      }
      try {
        var ok = window.find(q, false, d.dir === 'prev', true, false, false, false);
        var text = (document.body && document.body.innerText) || '';
        var escaped = q.replace(/[.*+?^\\$\\{\\}()|\\[\\]\\\\]/g, '\\\\$&');
        var matches = text.match(new RegExp(escaped, 'gi'));
        window.parent.postMessage({ type: 'THEMAT_BROWSER_FIND_RESULT', found: Boolean(ok), count: matches ? matches.length : 0 }, '*');
      } catch (e) {
        window.parent.postMessage({ type: 'THEMAT_BROWSER_FIND_RESULT', found: false, count: 0 }, '*');
      }
    }
  });
  function emitMeta() {
    window.parent.postMessage({ type: 'THEMAT_BROWSER_META', title: document.title || new URL(currentPageUrl).hostname, url: currentPageUrl }, '*');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', emitMeta);
  else emitMeta();
})();
</script>`;

      if (/<head\b[^>]*>/i.test(html)) {
        html = html.replace(/<head\b([^>]*)>/i, `<head$1>\n${baseTag}`);
      } else {
        html = `${baseTag}\n${html}`;
      }

      if (/<\/body>/i.test(html)) {
        html = html.replace(/<\/body>/i, `${bridgeScript}\n</body>`);
      } else {
        html = `${html}\n${bridgeScript}`;
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch {
      res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8').send(
        `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"></head><body style="background:#0a0b0f;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:90vh;text-align:center;padding:24px;"><div><h2 style="margin-bottom:8px;">تعذر فتح الموقع عبر المتصفح الداخلي</h2><p style="color:#94a3b8;font-size:14px;">تحقق من صحة الرابط أو جرب تفعيل وضع العرض المباشر.</p></div></body></html>`
      );
    }
  });

  app.get('/api/media-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const requestedName = typeof req.query.filename === 'string' ? req.query.filename.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ ok: false, error: 'Missing url parameter' });
      return;
    }

    try {
      const { response, finalUrl } = await safeFetchExternal(rawUrl, { timeoutMs: 45000 });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        res.status(response.status).json({ ok: false, error: `HTTP ${response.status}` });
        return;
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const lowerCt = contentType.toLowerCase();
      if (lowerCt.includes('text/html')) {
        await response.body?.cancel().catch(() => {});
        res.status(422).json({
          ok: false,
          code: 'HTML_PAGE',
          error: 'الرابط صفحة ويب وليس ملف وسائط مباشر',
        });
        return;
      }

      const isHlsPlaylist =
        lowerCt.includes('mpegurl') ||
        new URL(finalUrl).pathname.toLowerCase().endsWith('.m3u8');

      if (isHlsPlaylist) {
        const playlistText = await readLimitedText(response, 2 * 1024 * 1024);
        const rewritten = rewriteM3u8Playlist(playlistText, finalUrl);
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(rewritten);
        return;
      }

      const contentLengthHeader = response.headers.get('content-length');
      const contentLength = Number(contentLengthHeader || '0');
      if (contentLength > MAX_PROXY_BYTES) {
        await response.body?.cancel().catch(() => {});
        res.status(413).json({ ok: false, error: 'حجم الملف يتجاوز الحد المسموح (150 ميجابايت)' });
        return;
      }

      res.setHeader('Content-Type', contentType);
      if (contentLengthHeader && Number.isFinite(contentLength) && contentLength > 0) {
        res.setHeader('Content-Length', contentLengthHeader);
      }
      const forceDownload = req.query.download === '1';
      const fallbackTail = new URL(finalUrl).pathname.split('/').pop() || 'media_file';
      const resolvedFileName = sanitizeFileName(requestedName || fallbackTail, 'media_file').replace(/"/g, '');
      const asciiFallback = resolvedFileName.replace(/[^\x20-\x7E]/g, '_') || 'media_file';
      res.setHeader(
        'Content-Disposition',
        `${forceDownload ? 'attachment' : 'inline'}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(resolvedFileName)}`
      );
      res.setHeader('X-Resolved-Filename', encodeURIComponent(resolvedFileName));

      const reader = response.body?.getReader();
      if (!reader) {
        res.end();
        return;
      }

      let streamed = 0;
      res.on('close', () => {
        reader.cancel().catch(() => {});
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        streamed += value.byteLength;
        if (streamed > MAX_PROXY_BYTES) {
          await reader.cancel().catch(() => {});
          res.destroy();
          return;
        }
        const canContinue = res.write(Buffer.from(value));
        if (!canContinue) {
          await new Promise<void>((resolve) => res.once('drain', resolve));
        }
      }
      res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ ok: false, error: 'تعذر جلب الملف من الرابط المحدد' });
      } else {
        res.end();
      }
    }
  });

  // Real video-to-audio extraction using ffmpeg (SSRF-safe, temp-file cleaned up, no shell)
  app.get('/api/extract-audio', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const requestedName = typeof req.query.filename === 'string' ? req.query.filename.trim() : '';
    const rawFormat = typeof req.query.format === 'string' ? req.query.format.trim().toLowerCase() : 'mp3';
    const rawBitrate = typeof req.query.bitrate === 'string' ? req.query.bitrate.trim().toLowerCase() : '192k';

    if (!rawUrl) {
      res.status(400).json({ ok: false, error: 'Missing url parameter' });
      return;
    }

    const allowedFormats: Record<string, { ext: string; mime: string; args: (br: string) => string[] }> = {
      mp3: {
        ext: 'mp3',
        mime: 'audio/mpeg',
        args: (br) => ['-vn', '-acodec', 'libmp3lame', '-b:a', br],
      },
      m4a: {
        ext: 'm4a',
        mime: 'audio/mp4',
        args: (br) => ['-vn', '-acodec', 'aac', '-b:a', br, '-movflags', '+faststart'],
      },
      aac: {
        ext: 'm4a',
        mime: 'audio/mp4',
        args: (br) => ['-vn', '-acodec', 'aac', '-b:a', br, '-movflags', '+faststart'],
      },
      wav: {
        ext: 'wav',
        mime: 'audio/wav',
        args: () => ['-vn', '-acodec', 'pcm_s16le'],
      },
      flac: {
        ext: 'flac',
        mime: 'audio/flac',
        args: () => ['-vn', '-acodec', 'flac'],
      },
    };

    const allowedBitrates = new Set(['64k', '128k', '192k', '256k', '320k']);
    const fmtCfg = allowedFormats[rawFormat] || allowedFormats.mp3;
    const bitrate = allowedBitrates.has(rawBitrate) ? rawBitrate : '192k';

    const jobId = crypto.randomBytes(8).toString('hex');
    const tmpDir = os.tmpdir();
    const inputPath = path.join(tmpDir, `st_vid_${jobId}.bin`);
    const outputPath = path.join(tmpDir, `st_aud_${jobId}.${fmtCfg.ext}`);

    const cleanup = () => {
      fs.promises.unlink(inputPath).catch(() => {});
      fs.promises.unlink(outputPath).catch(() => {});
    };

    try {
      const { response, finalUrl } = await safeFetchExternal(rawUrl, { timeoutMs: 45000 });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        res.status(response.status).json({ ok: false, error: `HTTP ${response.status}` });
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        await response.body?.cancel().catch(() => {});
        res.status(422).json({
          ok: false,
          code: 'HTML_PAGE',
          error: 'الرابط صفحة ويب وليس ملف فيديو مباشر — لا يمكن استخراج الصوت منه مباشرةً.',
        });
        return;
      }

      const contentLength = Number(response.headers.get('content-length') || '0');
      if (contentLength > MAX_PROXY_BYTES) {
        await response.body?.cancel().catch(() => {});
        res.status(413).json({ ok: false, error: 'حجم الفيديو يتجاوز الحد المسموح (150 ميجابايت)' });
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        res.status(502).json({ ok: false, error: 'تعذر قراءة بيانات الفيديو من الرابط' });
        return;
      }

      const writeStream = fs.createWriteStream(inputPath);
      let downloaded = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          downloaded += value.byteLength;
          if (downloaded > MAX_PROXY_BYTES) {
            await reader.cancel().catch(() => {});
            writeStream.destroy();
            cleanup();
            res.status(413).json({ ok: false, error: 'حجم الفيديو يتجاوز الحد المسموح (150 ميجابايت)' });
            return;
          }
          if (!writeStream.write(Buffer.from(value))) {
            await new Promise<void>((resolve, reject) => {
              writeStream.once('drain', resolve);
              writeStream.once('error', reject);
            });
          }
        }
        await new Promise<void>((resolve, reject) => {
          writeStream.end(() => resolve());
          writeStream.once('error', reject);
        });
      } catch (writeErr) {
        writeStream.destroy();
        throw writeErr;
      }

      await new Promise<void>((resolve, reject) => {
        const ff = spawn('ffmpeg', ['-y', '-i', inputPath, ...fmtCfg.args(bitrate), outputPath], {
          shell: false,
          stdio: ['ignore', 'ignore', 'pipe'],
        });
        const timer = setTimeout(() => {
          ff.kill('SIGKILL');
          reject(new Error('FFMPEG_TIMEOUT'));
        }, 90000);
        let stderrTail = '';
        ff.stderr.on('data', (chunk: Buffer) => {
          stderrTail = (stderrTail + chunk.toString()).slice(-800);
        });
        ff.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
        ff.on('close', (code) => {
          clearTimeout(timer);
          if (code === 0) resolve();
          else reject(new Error(`FFMPEG_FAILED_${code}:${stderrTail}`));
        });
      });

      const stat = await fs.promises.stat(outputPath);
      const fallbackTail = new URL(finalUrl).pathname.split('/').pop() || 'audio';
      const baseName = sanitizeFileName(requestedName || fallbackTail, 'audio')
        .replace(/\.[a-z0-9]{2,5}$/i, '')
        .replace(/"/g, '')
        .trim() || 'audio';
      const finalFileName = `${baseName}.${fmtCfg.ext}`;
      const asciiFallback = finalFileName.replace(/[^\x20-\x7E]/g, '_') || `audio.${fmtCfg.ext}`;

      res.setHeader('Content-Type', fmtCfg.mime);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(finalFileName)}`
      );
      res.setHeader('X-Resolved-Filename', encodeURIComponent(finalFileName));

      const readStream = fs.createReadStream(outputPath);
      res.on('close', () => {
        readStream.destroy();
        cleanup();
      });
      readStream.on('error', () => {
        cleanup();
        if (!res.headersSent) {
          res.status(500).json({ ok: false, error: 'تعذر إرسال الملف الصوتي المستخرج' });
        } else {
          res.end();
        }
      });
      readStream.on('end', cleanup);
      readStream.pipe(res);
    } catch (err) {
      cleanup();
      if (!res.headersSent) {
        const msg = err instanceof Error ? err.message : '';
        res.status(502).json({
          ok: false,
          error:
            msg === 'FFMPEG_TIMEOUT'
              ? 'استغرق تحويل الفيديو إلى صوت وقتاً طويلاً'
              : 'تعذر استخراج الصوت من هذا الفيديو — تأكد من أن الرابط يحتوي على فيديو مباشر بمسار صوتي.',
        });
      } else {
        res.end();
      }
    }
  });

  // Safe URL & Website Security Scanner (reuses validateSafeExternalUrl for every hop)
  const MAX_SECURITY_SCAN_BYTES = 256 * 1024;
  const SHORTENER_HOSTS = new Set([
    'bit.ly', 'tinyurl.com', 't.co', 'is.gd', 'rb.gy', 'cutt.ly',
    'shorturl.at', 'goo.gl', 'ow.ly', 'rebrand.ly', 's.id', 'tiny.cc', 'buff.ly', 'v.gd',
  ]);
  const SUSPICIOUS_TLDS = new Set([
    'zip', 'mov', 'xyz', 'top', 'click', 'loan', 'gq', 'tk', 'ml', 'cf', 'ga',
    'buzz', 'work', 'support', 'quest', 'rest', 'kim', 'men', 'win', 'stream', 'download',
  ]);
  const DANGEROUS_EXTS = [
    '.exe', '.msi', '.bat', '.cmd', '.scr', '.vbs', '.vbe', '.js', '.jse',
    '.ps1', '.hta', '.jar', '.apk', '.lnk', '.pif', '.com', '.reg', '.iso', '.img',
  ];
  const ARCHIVE_EXTS = ['.zip', '.rar', '.7z', '.tar', '.gz', '.cab'];
  const PHISHING_KEYWORDS = [
    'login', 'signin', 'verify', 'verification', 'secure', 'update', 'account',
    'wallet', 'airdrop', 'claim', 'prize', 'gift', 'password', 'reset', 'unlock',
    'suspend', 'billing', 'confirm', 'free-money', 'bonus', 'kyc', 'seed', 'phrase',
  ];
  const BRAND_ROOT_MAP: Record<string, string[]> = {
    google: ['google.com', 'google.com.sa', 'google.ae', 'googleapis.com', 'youtube.com', 'youtu.be'],
    paypal: ['paypal.com'],
    apple: ['apple.com', 'icloud.com'],
    microsoft: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'microsoftonline.com'],
    whatsapp: ['whatsapp.com', 'whatsapp.net', 'wa.me'],
    facebook: ['facebook.com', 'fb.com', 'messenger.com'],
    instagram: ['instagram.com'],
    telegram: ['telegram.org', 't.me'],
    amazon: ['amazon.com', 'amazon.sa', 'amazon.ae', 'amazon.eg', 'amzn.to'],
    netflix: ['netflix.com'],
    binance: ['binance.com'],
    twitter: ['twitter.com', 'x.com'],
    tiktok: ['tiktok.com'],
    snapchat: ['snapchat.com'],
    stc: ['stc.com.sa'],
    alrajhi: ['alrajhibank.com.sa'],
  };

  function detectSampleMagic(buf: Buffer): { id: string; label: string; category: 'executable' | 'script' | 'archive' | 'image' | 'video' | 'pdf' | 'html' | 'unknown' } {
    if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) {
      return { id: 'pe_exe', label: 'ملف تنفيذي Windows (EXE/DLL)', category: 'executable' };
    }
    if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
      return { id: 'elf', label: 'ملف تنفيذي Linux (ELF)', category: 'executable' };
    }
    if (buf.length >= 4 && ((buf[0] === 0xfe && buf[1] === 0xed && buf[2] === 0xfa) || (buf[0] === 0xcf && buf[1] === 0xfa && buf[2] === 0xed && buf[3] === 0xfe))) {
      return { id: 'macho', label: 'ملف تنفيذي macOS (Mach-O)', category: 'executable' };
    }
    if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05)) {
      return { id: 'zip', label: 'أرشيف ZIP / APK / Office', category: 'archive' };
    }
    if (buf.length >= 4 && buf[0] === 0x52 && buf[1] === 0x61 && buf[2] === 0x72 && buf[3] === 0x21) {
      return { id: 'rar', label: 'أرشيف RAR', category: 'archive' };
    }
    if (buf.length >= 6 && buf[0] === 0x37 && buf[1] === 0x7a && buf[2] === 0xbc && buf[3] === 0xaf && buf[4] === 0x27 && buf[5] === 0x1c) {
      return { id: '7z', label: 'أرشيف 7-Zip', category: 'archive' };
    }
    if (buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
      return { id: 'pdf', label: 'مستند PDF', category: 'pdf' };
    }
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { id: 'jpeg', label: 'صورة JPEG', category: 'image' };
    }
    if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { id: 'png', label: 'صورة PNG', category: 'image' };
    }
    if (buf.length >= 6 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
      return { id: 'gif', label: 'صورة GIF', category: 'image' };
    }
    if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
      return { id: 'webp', label: 'صورة WEBP', category: 'image' };
    }
    if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
      return { id: 'mp4', label: 'فيديو MP4/MOV', category: 'video' };
    }
    if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      return { id: 'webm', label: 'فيديو WebM/MKV', category: 'video' };
    }
    if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) {
      return { id: 'shebang', label: 'ملف نصي تنفيذي (Script)', category: 'script' };
    }
    const headStr = buf.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
    if (headStr.startsWith('<!doctype html') || headStr.startsWith('<html') || headStr.startsWith('<script')) {
      return { id: 'html', label: 'صفحة ويب HTML', category: 'html' };
    }
    return { id: 'unknown', label: 'غير محدد / بيانات عامة', category: 'unknown' };
  }

  app.post('/api/security-scan', async (req, res) => {
    const rawBody = req.body as { url?: unknown } | undefined;
    let rawUrl = typeof rawBody?.url === 'string' ? rawBody.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ ok: false, error: 'أدخل رابطاً صحيحاً للفحص' });
      return;
    }
    if (!/^https?:\/\//i.test(rawUrl)) {
      rawUrl = `https://${rawUrl}`;
    }

    type Finding = {
      id: string;
      severity: 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
      title: string;
      detail: string;
    };

    const findings: Finding[] = [];
    const addFinding = (id: string, severity: Finding['severity'], title: string, detail: string) => {
      findings.push({ id, severity, title, detail });
    };

    let parsedInitial: URL;
    let canFetchNetwork = true;
    try {
      parsedInitial = await validateSafeExternalUrl(rawUrl);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'INVALID_URL';
      const sysCode = (err as { code?: string } | null)?.code || '';
      const isDnsFailure =
        code === 'DNS_UNRESOLVED' ||
        sysCode === 'ENOTFOUND' ||
        sysCode === 'EAI_AGAIN' ||
        sysCode === 'ENODATA' ||
        code.includes('ENOTFOUND') ||
        code.includes('EAI_AGAIN');
      if (isDnsFailure) {
        try {
          parsedInitial = new URL(rawUrl);
          if (parsedInitial.protocol !== 'http:' && parsedInitial.protocol !== 'https:') {
            throw new Error('UNSUPPORTED_SCHEME');
          }
          if (parsedInitial.username || parsedInitial.password) {
            res.status(400).json({
              ok: false,
              error: 'الرابط يحتوي على اسم مستخدم أو كلمة مرور مدمجة (أسلوب شائع في التصيد)',
              blocked: true,
            });
            return;
          }
          canFetchNetwork = false;
        } catch {
          res.status(400).json({ ok: false, error: 'الرابط غير صالح أو تعذر التحقق من النطاق الخاص به' });
          return;
        }
      } else {
        const msg =
          code === 'BLOCKED_IP' || code === 'BLOCKED_HOST'
            ? 'تم حجب الفحص لأن الرابط يشير إلى عنوان داخلي أو خاص غير مسموح به'
            : code === 'UNSUPPORTED_SCHEME'
            ? 'البروتوكول غير مدعوم — الروابط الآمنة تستخدم http أو https فقط'
            : code === 'CREDENTIALS_NOT_ALLOWED'
            ? 'الرابط يحتوي على اسم مستخدم أو كلمة مرور مدمجة (أسلوب شائع في التصيد)'
            : 'الرابط غير صالح أو تعذر التحقق من النطاق الخاص به';
        res.status(400).json({
          ok: false,
          error: msg,
          blocked: code === 'BLOCKED_IP' || code === 'BLOCKED_HOST' || code === 'CREDENTIALS_NOT_ALLOWED',
        });
        return;
      }
    }

    const analyzeUrlLexical = (u: URL, prefix: string) => {
      const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
      const lowerPath = decodeURIComponentSafe(u.pathname).toLowerCase();
      const fullLower = `${host}${lowerPath}${u.search.toLowerCase()}`;

      if (u.protocol === 'http:') {
        addFinding(`${prefix}_http`, 'MEDIUM', 'اتصال غير مشفّر (HTTP)', 'الموقع لا يستخدم التشفير HTTPS مما يعرّض البيانات للاعتراض.');
      }
      if (net.isIP(host)) {
        addFinding(`${prefix}_ip`, 'HIGH', 'استخدام عنوان IP مباشر بدلاً من نطاق', 'مواقع الاختراق والتصيد غالباً ما تستخدم أرقام IP مباشرة لإخفاء هويتها.');
      }
      if (host.includes('xn--')) {
        addFinding(`${prefix}_punycode`, 'HIGH', 'نطاق مموّه بأحرف مشابهة (Punycode)', 'هذا النطاق قد يستخدم أحرفاً أجنبية مشابهة لتقليد مواقع رسمية.');
      }
      if (SHORTENER_HOSTS.has(host)) {
        addFinding(`${prefix}_short`, 'MEDIUM', 'رابط مختصر يخفي الوجهة الحقيقية', `النطاق ${host} يختصر الروابط وقد يوجّهك إلى موقع مختلف.`);
      }
      const parts = host.split('.').filter(Boolean);
      const tld = parts[parts.length - 1] || '';
      if (SUSPICIOUS_TLDS.has(tld)) {
        addFinding(`${prefix}_tld`, 'MEDIUM', `امتداد نطاق عالي الخطورة (.${tld})`, `الامتداد .${tld} يُستخدم بشكل متكرر في حملات التصيد والروابط الملغمة.`);
      }
      if (parts.length >= 4 && !net.isIP(host)) {
        addFinding(`${prefix}_subdomains`, 'LOW', 'عدد كبير من النطاقات الفرعية', 'كثرة النطاقات الفرعية قد تُستخدم لتضليل المستخدم حول اسم الموقع الحقيقي.');
      }
      if (u.href.includes('@')) {
        addFinding(`${prefix}_at`, 'HIGH', 'رمز @ داخل الرابط', 'وجود الرمز @ في الرابط حيلة معروفة لتزييف اسم الموقع الظاهر.');
      }
      if (u.pathname.includes('\u202e')) {
        addFinding(`${prefix}_rlo`, 'HIGH', 'أحرف خفية لعكس اتجاه الاسم', 'حيلة خطيرة تُستخدم لإخفاء الامتداد الحقيقي للملف.');
      }

      // Check double / dangerous extensions
      const pathFile = lowerPath.split('/').filter(Boolean).pop() || '';
      const matchedDanger = DANGEROUS_EXTS.find((ext) => pathFile.endsWith(ext));
      if (matchedDanger) {
        addFinding(
          `${prefix}_danger_ext`,
          'HIGH',
          `رابط ملف تنفيذي خطير (${matchedDanger})`,
          'تحميل هذا النوع من الملفات وتشغيله قد يؤدي إلى اختراق الجهاز أو تثبيت برمجيات خبيثة.'
        );
      } else if (ARCHIVE_EXTS.some((ext) => pathFile.endsWith(ext))) {
        addFinding(
          `${prefix}_archive`,
          'MEDIUM',
          'رابط تحميل ملف مضغوط',
          'الملفات المضغوطة قد تخفي ملفات تنفيذية بداخلها؛ افحص محتواها بعد التحميل قبل الفتح.'
        );
      }
      const dotCount = (pathFile.match(/\./g) || []).length;
      if (dotCount >= 2 && matchedDanger) {
        addFinding(`${prefix}_double_ext`, 'HIGH', 'امتداد مزدوج مموّه', 'اسم الملف يجمع بين أكثر من امتداد لإيهامك بأنه صورة أو مستند بينما هو برنامج.');
      }

      // Brand impersonation check
      for (const [brand, officialDomains] of Object.entries(BRAND_ROOT_MAP)) {
        if (host.includes(brand)) {
          const isOfficial = officialDomains.some((d) => host === d || host.endsWith(`.${d}`));
          if (!isOfficial) {
            addFinding(
              `${prefix}_brand_${brand}`,
              'HIGH',
              `احتمال انتحال علامة تجارية (${brand})`,
              `النطاق ${host} يحتوي على اسم "${brand}" ولكنه ليس النطاق الرسمي للشركة.`
            );
            break;
          }
        }
      }

      // Phishing keywords
      const hitKeywords = PHISHING_KEYWORDS.filter((kw) => fullLower.includes(kw));
      if (hitKeywords.length >= 2) {
        addFinding(
          `${prefix}_phish_kw`,
          'MEDIUM',
          'كلمات حساسة مرتبطة بالتصيد',
          `يحتوي الرابط على كلمات شائعة في صفحات سرقة الحسابات (${hitKeywords.slice(0, 4).join('، ')}).`
        );
      }
    };

    const decodeURIComponentSafe = (str: string) => {
      try {
        return decodeURIComponent(str);
      } catch {
        return str;
      }
    };

    analyzeUrlLexical(parsedInitial, 'init');

    // Follow redirects manually, validating every hop
    const redirectChain: { url: string; status: number }[] = [];
    let currentUrl = parsedInitial.toString();
    let finalRes: Response | null = null;
    let fetchError: string | null = canFetchNetwork
      ? null
      : 'تعذر الوصول إلى النطاق عبر DNS (قد يكون غير نشط أو محجوباً)، تم عرض نتائج تحليل بنية الرابط.';

    if (canFetchNetwork) {
      try {
      for (let hop = 0; hop < 6; hop += 1) {
        const validatedHop = await validateSafeExternalUrl(currentUrl);
        const hopRes = await fetch(validatedHop.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(9000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; SafetyInspector/1.0)',
            Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
          },
        });

        redirectChain.push({ url: validatedHop.toString(), status: hopRes.status });

        if (hopRes.status >= 300 && hopRes.status < 400) {
          await hopRes.body?.cancel().catch(() => {});
          const location = hopRes.headers.get('location');
          if (!location) {
            finalRes = hopRes;
            break;
          }
          const nextUrl = new URL(location, validatedHop).toString();
          if (new URL(nextUrl).protocol === 'http:' && validatedHop.protocol === 'https:') {
            addFinding('https_downgrade', 'HIGH', 'خفض مستوى الأمان من HTTPS إلى HTTP', 'تم تحويل الاتصال المشفّر إلى اتصال غير مشفّر.');
          }
          currentUrl = nextUrl;
          continue;
        }
        finalRes = hopRes;
        break;
      }
    } catch {
      fetchError = 'تعذر الاتصال المباشر بالموقع (قد يكون متوقفاً أو يمنع الفحص الآلي)، تم الاعتماد على تحليل الرابط نفسه.';
    }
    }

    let finalUrl = redirectChain.length > 0 ? redirectChain[redirectChain.length - 1].url : parsedInitial.toString();
    let statusCode: number | null = null;
    let contentType = '';
    let contentLength = 0;
    let pageTitle = '';
    let sampleSha256 = '';
    let detectedSignature = 'غير متاح';
    let securityHeaders = {
      hsts: false,
      csp: false,
      xFrameOptions: false,
      xContentTypeOptions: false,
      referrerPolicy: false,
    };

    if (finalRes) {
      statusCode = finalRes.status;
      contentType = (finalRes.headers.get('content-type') || '').toLowerCase();
      contentLength = Number(finalRes.headers.get('content-length') || 0) || 0;
      const contentDisposition = (finalRes.headers.get('content-disposition') || '').toLowerCase();

      securityHeaders = {
        hsts: Boolean(finalRes.headers.get('strict-transport-security')),
        csp: Boolean(finalRes.headers.get('content-security-policy')),
        xFrameOptions: Boolean(finalRes.headers.get('x-frame-options')),
        xContentTypeOptions: Boolean(finalRes.headers.get('x-content-type-options')),
        referrerPolicy: Boolean(finalRes.headers.get('referrer-policy')),
      };

      const finalParsed = new URL(finalUrl);
      if (finalParsed.hostname.toLowerCase() !== parsedInitial.hostname.toLowerCase()) {
        addFinding(
          'cross_domain_redirect',
          'MEDIUM',
          'تحويل تلقائي إلى نطاق مختلف',
          `بدأ الرابط بـ ${parsedInitial.hostname} وتم توجيهك إلى ${finalParsed.hostname}.`
        );
        analyzeUrlLexical(finalParsed, 'final');
      }
      if (redirectChain.length >= 4) {
        addFinding('many_redirects', 'MEDIUM', 'سلسلة تحويلات طويلة', `مر الرابط بـ ${redirectChain.length} محطات قبل الوصول للوجهة النهائية.`);
      }
      if (contentDisposition.includes('attachment')) {
        const fnMatch = contentDisposition.match(/filename\*?=(?:utf-8'')?["']?([^"';]+)/i);
        const fn = fnMatch ? decodeURIComponentSafe(fnMatch[1]).toLowerCase() : '';
        if (DANGEROUS_EXTS.some((ext) => fn.endsWith(ext))) {
          addFinding('forced_danger_download', 'HIGH', 'تحميل تلقائي لملف تنفيذي', `الخادم يحاول تنزيل ملف خطير باسم: ${fn}`);
        } else {
          addFinding('forced_download', 'LOW', 'الرابط يبدأ تنزيل ملف مباشرة', fn ? `اسم الملف المقترح: ${fn}` : 'هذا الرابط يوجّه لتنزيل ملف بدلاً من فتح صفحة.');
        }
      }

      // Read capped sample of body (max 256 KB) without executing anything
      const chunks: Uint8Array[] = [];
      let total = 0;
      const reader = finalRes.body?.getReader();
      if (reader) {
        try {
          while (total < MAX_SECURITY_SCAN_BYTES) {
            const { done, value } = await reader.read();
            if (done || !value) break;
            const remaining = MAX_SECURITY_SCAN_BYTES - total;
            chunks.push(value.byteLength > remaining ? value.subarray(0, remaining) : value);
            total += Math.min(value.byteLength, remaining);
          }
        } catch {
          // ignore stream read interruptions
        } finally {
          await reader.cancel().catch(() => {});
        }
      }

      const sampleBuf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
      const { createHash } = await import('node:crypto');
      sampleSha256 = createHash('sha256').update(sampleBuf).digest('hex');

      const magic = detectSampleMagic(sampleBuf);
      detectedSignature = magic.label;

      if (magic.category === 'executable') {
        addFinding('magic_exe', 'HIGH', 'تم رصد توقيع ملف تنفيذي حقيقي', `المحتوى المُرجَع من الرابط هو ${magic.label}.`);
      } else if (magic.category === 'script') {
        addFinding('magic_script', 'HIGH', 'تم رصد ملف نصي تنفيذي (Script)', 'المحتوى يبدأ بتعليمة تشغيل مباشرة.');
      }

      if (contentType.includes('image/') && (magic.category === 'executable' || magic.category === 'html' || magic.category === 'script')) {
        addFinding('mime_mismatch_img', 'HIGH', 'تمويه نوع الصورة', `الخادم يصرّح بأن الرابط صورة لكن محتواه الفعلي: ${magic.label}.`);
      }
      if (contentType.includes('video/') && (magic.category === 'executable' || magic.category === 'html' || magic.category === 'script')) {
        addFinding('mime_mismatch_vid', 'HIGH', 'تمويه نوع الفيديو', `الخادم يصرّح بأن الرابط فيديو لكن محتواه الفعلي: ${magic.label}.`);
      }

      // Safe static text analysis for HTML pages
      if (contentType.includes('text/html') || magic.category === 'html') {
        const htmlText = sampleBuf.toString('utf8');
        const titleMatch = htmlText.match(/<title[^>]*>([\s\S]{1,160}?)<\/title>/i);
        if (titleMatch) {
          pageTitle = titleMatch[1].replace(/\s+/g, ' ').replace(/<[^>]*>/g, '').trim().slice(0, 120);
        }

        const lowerHtml = htmlText.toLowerCase();
        const hasPasswordField = /<input[^>]+type\s*=\s*["']?password["']?/i.test(htmlText);
        if (hasPasswordField && finalParsed.protocol === 'http:') {
          addFinding('pw_over_http', 'HIGH', 'نموذج كلمة مرور على اتصال غير مشفّر', 'الصفحة تطلب كلمة مرور دون تشفير HTTPS.');
        } else if (hasPasswordField) {
          const crossAction = /<form[^>]+action\s*=\s*["']https?:\/\/([^/"']+)/gi;
          let m: RegExpExecArray | null;
          while ((m = crossAction.exec(htmlText)) !== null) {
            const actionHost = m[1].toLowerCase();
            if (actionHost && actionHost !== finalParsed.hostname.toLowerCase() && !actionHost.endsWith(`.${finalParsed.hostname.toLowerCase()}`)) {
              addFinding('pw_cross_origin', 'HIGH', 'نموذج تسجيل دخول يرسل البيانات لموقع آخر', `تم رصد إرسال بيانات إلى النطاق: ${actionHost}.`);
              break;
            }
          }
        }

        if (/eval\s*\(\s*atob\s*\(|document\.write\s*\(\s*unescape\s*\(|String\.fromCharCode\s*\([^)]{25,}/i.test(htmlText)) {
          addFinding('obfuscated_js', 'HIGH', 'أكواد JavaScript مموّهة أو مشفّرة', 'تحتوي الصفحة على أنماط إخفاء شيفرات شائعة في حقن البرمجيات الخبيثة.');
        }

        if (/<iframe[^>]+(width\s*=\s*["']?0|height\s*=\s*["']?0|display\s*:\s*none|visibility\s*:\s*hidden)/i.test(htmlText)) {
          addFinding('hidden_iframe', 'MEDIUM', 'إطار مخفي (Hidden iFrame)', 'قد يُستخدم لتحميل صفحات أو إعلانات دون علم المستخدم.');
        }

        if (/<meta[^>]+http-equiv\s*=\s*["']?refresh/i.test(htmlText)) {
          addFinding('meta_refresh', 'LOW', 'تحويل تلقائي عبر Meta Refresh', 'الصفحة تقوم بإعادة التوجيه التلقائي بعد لحظات.');
        }

        if (lowerHtml.includes('ms-msdt:') || lowerHtml.includes('ms-appinstaller:')) {
          addFinding('danger_protocol', 'HIGH', 'رابط بروتوكول نظام خطير', 'الصفحة تحتوي على روابط تستهدف برامج النظام مباشرة.');
        }

        const missingHeaders: string[] = [];
        if (!securityHeaders.hsts && finalParsed.protocol === 'https:') missingHeaders.push('HSTS');
        if (!securityHeaders.csp) missingHeaders.push('CSP');
        if (!securityHeaders.xFrameOptions) missingHeaders.push('X-Frame-Options');
        if (!securityHeaders.xContentTypeOptions) missingHeaders.push('X-Content-Type-Options');
        if (missingHeaders.length >= 3) {
          addFinding('missing_headers', 'LOW', 'نقص في ترويسات الحماية الأساسية', `الترويسات غير الموجودة: ${missingHeaders.join('، ')}.`);
        }
      }
    } else if (fetchError) {
      addFinding('fetch_unreachable', 'INFO', 'لم يكتمل جلب محتوى الصفحة', fetchError);
    }

    // Deduplicate findings by title
    const uniqueFindings: Finding[] = [];
    const seenTitles = new Set<string>();
    for (const f of findings) {
      if (seenTitles.has(f.title)) continue;
      seenTitles.add(f.title);
      uniqueFindings.push(f);
    }

    let penalty = 0;
    for (const f of uniqueFindings) {
      if (f.severity === 'HIGH') penalty += 32;
      else if (f.severity === 'MEDIUM') penalty += 15;
      else if (f.severity === 'LOW') penalty += 6;
    }
    const score = Math.max(0, Math.min(100, 100 - penalty));
    const hasHigh = uniqueFindings.some((f) => f.severity === 'HIGH');
    const riskLevel: 'SAFE' | 'CAUTION' | 'DANGER' =
      hasHigh || score < 50 ? 'DANGER' : score < 80 ? 'CAUTION' : 'SAFE';

    const summaryAr =
      riskLevel === 'DANGER'
        ? 'تحذير: تم رصد مؤشرات خطر مرتفعة — يُنصح بعدم فتح الرابط أو إدخال أي بيانات شخصية.'
        : riskLevel === 'CAUTION'
        ? 'تنبيه: توجد ملاحظات تحتاج حذراً قبل المتابعة أو التحميل.'
        : 'لم يتم رصد مؤشرات اختراق أو تصيد واضحة في هذا الفحص الأولي.';

    res.json({
      ok: true,
      result: {
        targetUrl: parsedInitial.toString(),
        finalUrl,
        host: (() => {
          try {
            return new URL(finalUrl).hostname;
          } catch {
            return parsedInitial.hostname;
          }
        })(),
        statusCode,
        contentType: contentType || 'غير معروف',
        contentLength,
        pageTitle,
        detectedSignature,
        sampleSha256,
        redirectChain,
        securityHeaders,
        score,
        riskLevel,
        summaryAr,
        findings: uniqueFindings,
        scannedAt: Date.now(),
      },
    });
  });

  // ── Safe REST Client Proxy for Developer API Testing (strict public-host enforcement) ──
  app.post('/api/rest-request', async (req, res) => {
    const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
    const BLOCKED_REQ_HEADERS = new Set([
      'host',
      'content-length',
      'connection',
      'transfer-encoding',
      'keep-alive',
      'upgrade',
      'proxy-authorization',
      'proxy-authenticate',
      'te',
      'trailers',
      'origin',
      'referer',
    ]);
    const MAX_REST_BODY_BYTES = 1024 * 1024; // 1 MB cap

    try {
      const bodyObj = (req.body || {}) as {
        method?: unknown;
        url?: unknown;
        headers?: unknown;
        body?: unknown;
      };

      const method = String(bodyObj.method || 'GET').toUpperCase().trim();
      if (!ALLOWED_METHODS.has(method)) {
        res.status(400).json({ ok: false, error: 'نوع الطلب HTTP غير مدعوم.' });
        return;
      }

      const rawUrl = typeof bodyObj.url === 'string' ? bodyObj.url.trim() : '';
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl) || rawUrl.length > 2048) {
        res.status(400).json({ ok: false, error: 'أدخل رابطاً صالحاً يبدأ بـ http:// أو https://.' });
        return;
      }

      const outgoingHeaders: Record<string, string> = {
        'User-Agent': 'ThematStudio-ApiInspector/1.0',
      };
      if (Array.isArray(bodyObj.headers)) {
        for (const row of bodyObj.headers.slice(0, 40)) {
          if (!row || typeof row !== 'object') continue;
          const k = String((row as { key?: unknown }).key || '').trim();
          const v = String((row as { value?: unknown }).value || '');
          const lower = k.toLowerCase();
          if (
            !k ||
            !/^[a-zA-Z0-9-]+$/.test(k) ||
            BLOCKED_REQ_HEADERS.has(lower) ||
            lower.startsWith('x-forwarded-') ||
            lower.startsWith('cf-') ||
            lower.startsWith('sec-')
          ) {
            continue;
          }
          outgoingHeaders[k] = v.slice(0, 4096);
        }
      }

      let reqBodyStr: string | undefined;
      if (method !== 'GET' && method !== 'HEAD' && typeof bodyObj.body === 'string' && bodyObj.body.length > 0) {
        if (Buffer.byteLength(bodyObj.body, 'utf8') > 512 * 1024) {
          res.status(400).json({ ok: false, error: 'حجم نص الطلب يتجاوز الحد المسموح (512 ك.ب).' });
          return;
        }
        reqBodyStr = bodyObj.body;
      }

      const startedAt = Date.now();
      let currentUrl = rawUrl;
      let finalResponse: Response | null = null;
      const redirectChain: string[] = [];

      for (let hop = 0; hop <= 5; hop++) {
        let validated: URL;
        try {
          validated = await validateSafeExternalUrl(currentUrl);
        } catch (err) {
          const code = err instanceof Error ? err.message : 'BLOCKED';
          const msg =
            code === 'BLOCKED_IP' || code === 'BLOCKED_HOST'
              ? 'يُمنع إرسال الطلبات إلى العناوين المحلية أو الخاصة.'
              : code === 'DNS_UNRESOLVED'
              ? 'تعذر العثور على النطاق عبر DNS.'
              : 'الرابط غير صالح أو غير مسموح به.';
          res.status(400).json({ ok: false, error: msg });
          return;
        }

        const resp = await fetch(validated.toString(), {
          method: hop === 0 ? method : 'GET',
          headers: outgoingHeaders,
          body: hop === 0 ? reqBodyStr : undefined,
          redirect: 'manual',
          signal: AbortSignal.timeout(12000),
        });

        if (resp.status >= 300 && resp.status < 400) {
          const loc = resp.headers.get('location');
          await resp.body?.cancel().catch(() => {});
          if (loc && hop < 5) {
            const nextParsed = new URL(loc, validated);
            if (nextParsed.origin !== validated.origin) {
              for (const key of Object.keys(outgoingHeaders)) {
                const lower = key.toLowerCase();
                if (lower === 'authorization' || lower === 'cookie' || lower === 'proxy-authorization') {
                  delete outgoingHeaders[key];
                }
              }
            }
            const nextUrl = nextParsed.toString();
            redirectChain.push(nextUrl);
            currentUrl = nextUrl;
            continue;
          }
        }
        finalResponse = resp;
        currentUrl = validated.toString();
        break;
      }

      if (!finalResponse) {
        res.status(502).json({ ok: false, error: 'تعذر إكمال الاتصال بالخادم.' });
        return;
      }

      const durationMs = Math.max(1, Date.now() - startedAt);
      const responseHeaders: { key: string; value: string }[] = [];
      finalResponse.headers.forEach((value, key) => {
        responseHeaders.push({ key, value });
      });

      const contentType = finalResponse.headers.get('content-type') || '';
      const isBinary =
        /^image\//i.test(contentType) ||
        /^audio\//i.test(contentType) ||
        /^video\//i.test(contentType) ||
        /octet-stream|pdf|zip/i.test(contentType);

      let responseBody = '';
      let sizeBytes = 0;
      let truncated = false;

      if (finalResponse.body && method !== 'HEAD') {
        const reader = finalResponse.body.getReader();
        const chunks: Uint8Array[] = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          sizeBytes += value.byteLength;
          if (sizeBytes > MAX_REST_BODY_BYTES) {
            truncated = true;
            await reader.cancel().catch(() => {});
            break;
          }
          chunks.push(value);
        }
        const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
        if (isBinary) {
          responseBody = `[محتوى ثنائي: ${contentType || 'binary'} — الحجم ${buf.length} بايت]`;
        } else {
          responseBody = buf.toString('utf8');
        }
      }

      res.json({
        ok: true,
        result: {
          finalUrl: currentUrl,
          redirectChain,
          status: finalResponse.status,
          statusText: finalResponse.statusText || '',
          durationMs,
          sizeBytes,
          truncated,
          contentType,
          headers: responseHeaders,
          body: responseBody,
          isBinary,
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'TimeoutError'
          ? 'انتهت مهلة الاتصال بالخادم (12 ثانية).'
          : 'فشل إرسال الطلب — تحقق من صحة الرابط أو توفر الاتصال.';
      res.status(502).json({ ok: false, error: msg });
    }
  });

  // ── Safe Public Host DNS Lookup (read-only public diagnostics) ──
  app.post('/api/host-dns', async (req, res) => {
    try {
      const rawHost = String((req.body as { host?: unknown })?.host || '')
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .split('/')[0]
        .split(':')[0]
        .replace(/^\[|\]$/g, '');

      if (!rawHost || rawHost.length > 253 || !/^[a-z0-9.-]+$/.test(rawHost)) {
        res.status(400).json({ ok: false, error: 'اسم النطاق غير صالح.' });
        return;
      }
      if (
        rawHost === 'localhost' ||
        rawHost.endsWith('.localhost') ||
        rawHost.endsWith('.local') ||
        rawHost.endsWith('.internal') ||
        (net.isIP(rawHost) && !isPublicIp(rawHost))
      ) {
        res.status(400).json({ ok: false, error: 'يُمنع فحص العناوين المحلية أو الخاصة.' });
        return;
      }

      const [aRecords, aaaaRecords, cnameRecords, mxRecords, nsRecords, txtRecords] =
        await Promise.all([
          dns.resolve4(rawHost).catch(() => [] as string[]),
          dns.resolve6(rawHost).catch(() => [] as string[]),
          dns.resolveCname(rawHost).catch(() => [] as string[]),
          dns.resolveMx(rawHost).catch(() => [] as { exchange: string; priority: number }[]),
          dns.resolveNs(rawHost).catch(() => [] as string[]),
          dns.resolveTxt(rawHost).catch(() => [] as string[][]),
        ]);

      const safeA = aRecords.filter((ip) => isPublicIp(ip));
      const safeAaaa = aaaaRecords.filter((ip) => isPublicIp(ip));

      res.json({
        ok: true,
        host: rawHost,
        records: {
          a: safeA,
          aaaa: safeAaaa,
          cname: cnameRecords.slice(0, 10),
          mx: mxRecords.slice(0, 10).map((m) => `${m.priority} ${m.exchange}`),
          ns: nsRecords.slice(0, 10),
          txt: txtRecords.slice(0, 8).map((parts) => parts.join('').slice(0, 200)),
        },
        checkedAt: Date.now(),
      });
    } catch {
      res.status(502).json({ ok: false, error: 'تعذر جلب سجلات DNS لهذا النطاق.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
