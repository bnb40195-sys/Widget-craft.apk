export type SecurityRiskLevel = 'SAFE' | 'CAUTION' | 'DANGER';
export type SecurityFindingSeverity = 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
export type SecurityScanKind = 'WEBSITE' | 'LINK' | 'VIDEO' | 'IMAGE' | 'FILE';

export interface SecurityFinding {
  id: string;
  severity: SecurityFindingSeverity;
  title: string;
  detail: string;
}

export interface SecurityScanResult {
  id: string;
  kind: SecurityScanKind;
  targetName: string;
  targetSubtitle: string;
  finalUrl?: string;
  statusCode?: number | null;
  contentType?: string;
  sizeBytes?: number;
  sha256?: string;
  detectedSignature?: string;
  mediaDimensions?: string;
  redirectChain?: { url: string; status: number }[];
  securityHeaders?: {
    hsts: boolean;
    csp: boolean;
    xFrameOptions: boolean;
    xContentTypeOptions: boolean;
    referrerPolicy: boolean;
  };
  entropy?: number;
  score: number;
  riskLevel: SecurityRiskLevel;
  summaryAr: string;
  findings: SecurityFinding[];
  scannedAt: number;
}

const HISTORY_KEY = 'themat_security_scans_v1';

export function loadSecurityScanHistory(): SecurityScanResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function saveSecurityScanHistory(items: SecurityScanResult[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}

export function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return 'غير معروف';
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
}

export function getScanKindLabel(kind: SecurityScanKind): string {
  switch (kind) {
    case 'WEBSITE':
      return 'موقع ويب';
    case 'LINK':
      return 'رابط';
    case 'VIDEO':
      return 'فيديو';
    case 'IMAGE':
      return 'صورة';
    case 'FILE':
      return 'ملف';
  }
}

const DANGEROUS_EXTENSIONS = [
  '.exe', '.msi', '.bat', '.cmd', '.scr', '.vbs', '.vbe', '.js', '.jse',
  '.ps1', '.hta', '.jar', '.apk', '.lnk', '.pif', '.com', '.reg', '.iso', '.img',
  '.dll', '.sys', '.sh', '.py', '.wsf',
];

const ARCHIVE_EXTENSIONS = ['.zip', '.rar', '.7z', '.tar', '.gz', '.cab'];
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg', '.ico', '.avif', '.heic'];
const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.webm', '.mkv', '.avi', '.flv', '.m4v', '.3gp', '.wmv', '.ts'];

interface MagicInfo {
  id: string;
  label: string;
  category: 'executable' | 'script' | 'archive' | 'image' | 'video' | 'pdf' | 'html' | 'unknown';
}

function detectFileMagic(bytes: Uint8Array): MagicInfo {
  const ascii = (start: number, end: number) => {
    let s = '';
    for (let i = start; i < Math.min(end, bytes.length); i += 1) {
      s += String.fromCharCode(bytes[i]);
    }
    return s;
  };

  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return { id: 'pe_exe', label: 'ملف تنفيذي Windows (EXE/DLL)', category: 'executable' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return { id: 'elf', label: 'ملف تنفيذي Linux (ELF)', category: 'executable' };
  }
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0xfe && bytes[1] === 0xed && bytes[2] === 0xfa) ||
      (bytes[0] === 0xcf && bytes[1] === 0xfa && bytes[2] === 0xed && bytes[3] === 0xfe))
  ) {
    return { id: 'macho', label: 'ملف تنفيذي macOS (Mach-O)', category: 'executable' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05)) {
    return { id: 'zip', label: 'أرشيف ZIP / APK / Office', category: 'archive' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x52 && bytes[1] === 0x61 && bytes[2] === 0x72 && bytes[3] === 0x21) {
    return { id: 'rar', label: 'أرشيف RAR', category: 'archive' };
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x37 &&
    bytes[1] === 0x7a &&
    bytes[2] === 0xbc &&
    bytes[3] === 0xaf &&
    bytes[4] === 0x27 &&
    bytes[5] === 0x1c
  ) {
    return { id: '7z', label: 'أرشيف 7-Zip', category: 'archive' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { id: 'pdf', label: 'مستند PDF', category: 'pdf' };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { id: 'jpeg', label: 'صورة JPEG', category: 'image' };
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { id: 'png', label: 'صورة PNG', category: 'image' };
  }
  if (bytes.length >= 6 && ascii(0, 4) === 'GIF8') {
    return { id: 'gif', label: 'صورة GIF', category: 'image' };
  }
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
    return { id: 'webp', label: 'صورة WEBP', category: 'image' };
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { id: 'bmp', label: 'صورة BMP', category: 'image' };
  }
  if (bytes.length >= 12 && ascii(4, 8) === 'ftyp') {
    return { id: 'mp4', label: 'فيديو MP4/MOV', category: 'video' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { id: 'webm', label: 'فيديو WebM/MKV', category: 'video' };
  }
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'AVI ') {
    return { id: 'avi', label: 'فيديو AVI', category: 'video' };
  }
  if (bytes.length >= 3 && ascii(0, 3) === 'FLV') {
    return { id: 'flv', label: 'فيديو FLV', category: 'video' };
  }
  if (bytes.length >= 2 && bytes[0] === 0x23 && bytes[1] === 0x21) {
    return { id: 'shebang', label: 'ملف نصي تنفيذي (Script)', category: 'script' };
  }

  const headText = ascii(0, 300).trimStart().toLowerCase();
  if (headText.startsWith('<svg') || headText.includes('<svg ')) {
    return { id: 'svg', label: 'صورة متجهية SVG', category: 'image' };
  }
  if (headText.startsWith('<!doctype html') || headText.startsWith('<html') || headText.startsWith('<script')) {
    return { id: 'html', label: 'صفحة ويب HTML / Script', category: 'html' };
  }
  return { id: 'unknown', label: 'ملف بيانات غير معروف التوقيع', category: 'unknown' };
}

function calculateEntropy(bytes: Uint8Array): number {
  const sampleLen = Math.min(bytes.length, 128 * 1024);
  if (sampleLen === 0) return 0;
  const counts = new Uint32Array(256);
  for (let i = 0; i < sampleLen; i += 1) {
    counts[bytes[i]] += 1;
  }
  let entropy = 0;
  for (let i = 0; i < 256; i += 1) {
    if (counts[i] === 0) continue;
    const p = counts[i] / sampleLen;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(2));
}

async function computeSha256(buffer: ArrayBuffer): Promise<string> {
  if (!window.crypto?.subtle) return '';
  const digest = await window.crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function probeMediaDimensions(file: File, kind: 'IMAGE' | 'VIDEO'): Promise<string | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const cleanup = () => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(undefined);
    }, 2500);

    if (kind === 'IMAGE') {
      const img = new Image();
      img.onload = () => {
        window.clearTimeout(timer);
        const dim = `${img.naturalWidth}×${img.naturalHeight}`;
        cleanup();
        resolve(dim);
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        cleanup();
        resolve(undefined);
      };
      img.src = url;
      return;
    }

    const vid = document.createElement('video');
    vid.preload = 'metadata';
    vid.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(vid.duration) ? `${Math.round(vid.duration)} ث` : '';
      const res = vid.videoWidth && vid.videoHeight ? `${vid.videoWidth}×${vid.videoHeight}` : '';
      cleanup();
      resolve([res, dur].filter(Boolean).join(' · ') || undefined);
    };
    vid.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(undefined);
    };
    vid.src = url;
  });
}

function detectTrailingMarkerPayload(bytes: Uint8Array, magicId: string): boolean {
  if (bytes.length < 64) return false;
  if (magicId === 'jpeg') {
    // Search backward for JPEG EOI (FF D9)
    for (let i = bytes.length - 2; i >= Math.max(0, bytes.length - 256 * 1024); i -= 1) {
      if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
        const trailing = bytes.length - (i + 2);
        return trailing > 128;
      }
    }
  }
  if (magicId === 'png') {
    // Search for PNG IEND chunk marker (49 45 4E 44 AE 42 60 82)
    const sig = [0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
    for (let i = bytes.length - 8; i >= Math.max(0, bytes.length - 256 * 1024); i -= 1) {
      let ok = true;
      for (let j = 0; j < 8; j += 1) {
        if (bytes[i + j] !== sig[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const trailing = bytes.length - (i + 8);
        return trailing > 64;
      }
    }
  }
  return false;
}

export async function scanLocalFile(
  file: File,
  preferredKind: 'IMAGE' | 'VIDEO' | 'FILE'
): Promise<SecurityScanResult> {
  const findings: SecurityFinding[] = [];
  const addFinding = (id: string, severity: SecurityFindingSeverity, title: string, detail: string) => {
    findings.push({ id, severity, title, detail });
  };

  const name = file.name;
  const lowerName = name.toLowerCase();
  const extMatch = lowerName.match(/(\.[a-z0-9]{1,8})$/i);
  const ext = extMatch ? extMatch[1] : '';

  // Read up to 20 MB for SHA-256 hash; for larger videos hash first 4 MB sample
  const hashSlice = file.size <= 20 * 1024 * 1024 ? file : file.slice(0, 4 * 1024 * 1024);
  const fullBuf = await hashSlice.arrayBuffer();
  const bytes = new Uint8Array(fullBuf);
  const sha256 = await computeSha256(fullBuf);
  const magic = detectFileMagic(bytes);
  const entropy = calculateEntropy(bytes);

  // Detect tail bytes separately if file is larger than 20 MB
  let tailBytes: Uint8Array | null = null;
  if (file.size > bytes.length && (magic.id === 'jpeg' || magic.id === 'png')) {
    const tailBuf = await file.slice(Math.max(0, file.size - 128 * 1024)).arrayBuffer();
    tailBytes = new Uint8Array(tailBuf);
  }

  // 1. Filename tricks (RLO unicode, double extension, dangerous ext)
  if (name.includes('\u202e')) {
    addFinding('rlo_trick', 'HIGH', 'اسم ملف مموّه بعكس اتجاه الأحرف', 'حيلة خطيرة تُستخدم لإظهار امتداد صورة أو فيديو بينما الملف الحقيقي برنامج.');
  }
  const matchedDangerExt = DANGEROUS_EXTENSIONS.find((d) => lowerName.endsWith(d));
  if (matchedDangerExt) {
    addFinding(
      'danger_ext',
      'HIGH',
      `امتداد ملف تنفيذي عالي الخطورة (${matchedDangerExt})`,
      'هذا النوع من الملفات يمكنه تنفيذ أوامر مباشرة على الجهاز أو تثبيت برمجيات ضارة.'
    );
  } else if (ARCHIVE_EXTENSIONS.some((a) => lowerName.endsWith(a))) {
    addFinding('archive_ext', 'MEDIUM', 'ملف مضغوط يحتاج فحص محتوياته', 'قد يحتوي الأرشيف على ملفات تنفيذية أو نصوص برمجية مخفية بداخله.');
  }
  const dotCount = (lowerName.match(/\./g) || []).length;
  if (dotCount >= 2 && (matchedDangerExt || lowerName.includes('.exe.') || lowerName.includes('.apk.') || lowerName.includes('.scr.'))) {
    addFinding('double_ext', 'HIGH', 'امتداد مزدوج للتمويه', 'اسم الملف يضم أكثر من امتداد لإيهامك بأنه ملف آمن.');
  }

  // 2. Magic byte signature verification
  const expectsImage = preferredKind === 'IMAGE' || IMAGE_EXTENSIONS.includes(ext) || file.type.startsWith('image/');
  const expectsVideo = preferredKind === 'VIDEO' || VIDEO_EXTENSIONS.includes(ext) || file.type.startsWith('video/');

  if (magic.category === 'executable') {
    addFinding('magic_exe', 'HIGH', `تم اكتشاف توقيع برنامج تنفيذي (${magic.label})`, 'محتوى الملف الفعلي هو برنامج قابل للتشغيل، ويُنصح بعدم فتحه.');
  }
  if (magic.category === 'script') {
    addFinding('magic_script', 'HIGH', 'تم اكتشاف ملف نصي تنفيذي (Script)', 'الملف يحتوي على أوامر تشغيل تلقائية.');
  }
  if (expectsImage && magic.category !== 'image' && magic.category !== 'unknown') {
    addFinding(
      'img_mismatch',
      'HIGH',
      'تلاعب في نوع الصورة (توقيع غير مطابق)',
      `الملف يظهر كصورة لكنه في الحقيقة: ${magic.label}.`
    );
  }
  if (expectsVideo && magic.category !== 'video' && magic.category !== 'unknown') {
    addFinding(
      'vid_mismatch',
      'HIGH',
      'تلاعب في نوع الفيديو (توقيع غير مطابق)',
      `الملف يظهر كفيديو لكنه في الحقيقة: ${magic.label}.`
    );
  }
  if (expectsVideo && file.size > 0 && file.size < 4096) {
    addFinding('tiny_video', 'MEDIUM', 'حجم الفيديو صغير جداً بشكل غير طبيعي', 'ملف فيديو بهذا الحجم قد يكون تالفاً أو مموهاً.');
  }

  // 3. Static text/payload scan (safe — never executed)
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const textSample = decoder.decode(bytes.subarray(0, Math.min(bytes.length, 512 * 1024)));
  const lowerText = textSample.toLowerCase();

  if (magic.id === 'svg' || ext === '.svg') {
    if (/<script[\s>]/i.test(textSample) || /\bon(load|error|click|mouseover)\s*=/i.test(textSample) || /javascript:/i.test(textSample) || /<foreignobject/i.test(textSample)) {
      addFinding('svg_script', 'HIGH', 'صورة SVG تحتوي على شيفرات برمجية نشطة', 'يمكن لملفات SVG تنفيذ أكواد JavaScript خبيثة عند فتحها في المتصفح.');
    }
  }

  if (magic.id === 'pdf' || ext === '.pdf') {
    const pdfTriggers: string[] = [];
    if (/\/JavaScript\b|\/JS\b/.test(textSample)) pdfTriggers.push('JavaScript مدمج');
    if (/\/OpenAction\b|\/AA\b/.test(textSample)) pdfTriggers.push('تنفيذ تلقائي عند الفتح');
    if (/\/Launch\b/.test(textSample)) pdfTriggers.push('أمر تشغيل برنامج خارجي');
    if (/\/EmbeddedFile\b/.test(textSample)) pdfTriggers.push('ملف مرفق مخفي');
    if (pdfTriggers.length > 0) {
      addFinding(
        'pdf_risk',
        pdfTriggers.includes('أمر تشغيل برنامج خارجي') || pdfTriggers.includes('JavaScript مدمج') ? 'HIGH' : 'MEDIUM',
        'عناصر نشطة داخل ملف PDF',
        `تم رصد مؤشرات داخل المستند: ${pdfTriggers.join('، ')}.`
      );
    }
  }

  if (expectsImage || expectsVideo) {
    if (/<script[\s>]|powershell\s+-|wscript\.shell|activexobject|document\.write\s*\(/i.test(textSample)) {
      addFinding('polyglot_script', 'HIGH', 'تم رصد شيفرة برمجية مدسوسة داخل الوسائط', 'هذا الملف قد يكون مدمجاً (Polyglot) يحتوي على نص برمجي داخل صورة أو فيديو.');
    }
    const hasTrailing = detectTrailingMarkerPayload(tailBytes ?? bytes, magic.id);
    if (hasTrailing) {
      addFinding('trailing_payload', 'MEDIUM', 'بيانات إضافية مخفية بعد نهاية الملف', 'توجد بيانات زائدة ملتصقة بعد نهاية الصورة، وقد تُستخدم لإخفاء ملفات أخرى.');
    }
  } else if (
    magic.category === 'html' ||
    ['.html', '.htm', '.js', '.txt', '.vbs', '.ps1', '.bat', '.cmd', '.json', '.xml'].includes(ext)
  ) {
    const hits: string[] = [];
    if (/powershell|cmd\.exe|wscript\.shell|activexobject/i.test(textSample)) hits.push('أوامر نظام');
    if (/eval\s*\(\s*atob\s*\(|fromcharcode\s*\(/i.test(lowerText)) hits.push('شيفرات مموّهة');
    if (/javascript:|vbscript:/i.test(lowerText)) hits.push('روابط تشغيل برمجية');
    if (hits.length > 0) {
      addFinding('script_patterns', 'HIGH', 'أنماط برمجية مريبة داخل الملف', `تم العثور على: ${hits.join('، ')}.`);
    }
    if (entropy > 5.8 && file.size > 1024) {
      addFinding('high_entropy_text', 'MEDIUM', 'تشفير أو تمويه عالٍ داخل ملف نصي', `معدل العشوائية (Entropy: ${entropy}) مرتفع مما يوحي بشيفرة مضغوطة أو مخفية.`);
    }
  }

  // Probe dimensions safely for valid images/videos
  let mediaDimensions: string | undefined;
  if (preferredKind === 'IMAGE' && magic.category === 'image') {
    mediaDimensions = await probeMediaDimensions(file, 'IMAGE');
  } else if (preferredKind === 'VIDEO' && magic.category === 'video') {
    mediaDimensions = await probeMediaDimensions(file, 'VIDEO');
  }

  let penalty = 0;
  for (const f of findings) {
    if (f.severity === 'HIGH') penalty += 35;
    else if (f.severity === 'MEDIUM') penalty += 16;
    else if (f.severity === 'LOW') penalty += 6;
  }
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const hasHigh = findings.some((f) => f.severity === 'HIGH');
  const riskLevel: SecurityRiskLevel = hasHigh || score < 50 ? 'DANGER' : score < 80 ? 'CAUTION' : 'SAFE';

  const summaryAr =
    riskLevel === 'DANGER'
      ? 'تحذير: الملف يحمل مؤشرات خطرة أو توقيعاً مموهاً — يُنصح بعدم فتحه.'
      : riskLevel === 'CAUTION'
      ? 'تنبيه: توجد ملاحظات تستدعي الحذر قبل فتح الملف أو مشاركته.'
      : 'التوقيع الداخلي والمحتوى المفحوص يبدوان سليمين دون مؤشرات تمويه واضحة.';

  return {
    id: crypto.randomUUID(),
    kind: preferredKind,
    targetName: name,
    targetSubtitle: `${formatBytes(file.size)}${mediaDimensions ? ` · ${mediaDimensions}` : ''}`,
    contentType: file.type || 'غير محدد',
    sizeBytes: file.size,
    sha256,
    detectedSignature: magic.label,
    mediaDimensions,
    entropy,
    score,
    riskLevel,
    summaryAr,
    findings,
    scannedAt: Date.now(),
  };
}

export async function scanUrlOnServer(
  rawUrl: string,
  kind: 'WEBSITE' | 'LINK'
): Promise<{ ok: true; result: SecurityScanResult } | { ok: false; error: string }> {
  const response = await fetch('/api/security-scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: rawUrl.trim() }),
  });
  const data = (await response.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    result?: {
      targetUrl: string;
      finalUrl: string;
      host: string;
      statusCode: number | null;
      contentType: string;
      contentLength: number;
      pageTitle: string;
      detectedSignature: string;
      sampleSha256: string;
      redirectChain: { url: string; status: number }[];
      securityHeaders: {
        hsts: boolean;
        csp: boolean;
        xFrameOptions: boolean;
        xContentTypeOptions: boolean;
        referrerPolicy: boolean;
      };
      score: number;
      riskLevel: SecurityRiskLevel;
      summaryAr: string;
      findings: SecurityFinding[];
      scannedAt: number;
    };
  } | null;

  if (!response.ok || !data?.ok || !data.result) {
    return {
      ok: false,
      error: data?.error || 'تعذر إتمام فحص الرابط حالياً',
    };
  }

  const r = data.result;
  return {
    ok: true,
    result: {
      id: crypto.randomUUID(),
      kind,
      targetName: r.pageTitle || r.host || r.targetUrl,
      targetSubtitle: r.finalUrl,
      finalUrl: r.finalUrl,
      statusCode: r.statusCode,
      contentType: r.contentType,
      sizeBytes: r.contentLength,
      sha256: r.sampleSha256,
      detectedSignature: r.detectedSignature,
      redirectChain: r.redirectChain,
      securityHeaders: r.securityHeaders,
      score: r.score,
      riskLevel: r.riskLevel,
      summaryAr: r.summaryAr,
      findings: r.findings,
      scannedAt: r.scannedAt,
    },
  };
}
