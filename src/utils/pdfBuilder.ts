// Pure client-side Arabic + English multi-page PDF generator (no external libraries)
// Uses browser canvas text shaping for crisp RTL Arabic ligatures and wraps pages into a valid PDF 1.4 binary.

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const result: string[] = [];
  const rawParagraphs = text.replace(/\r/g, '').split('\n');
  for (const para of rawParagraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function isMostlyArabic(text: string): boolean {
  const arabicMatches = text.match(/[\u0600-\u06FF]/g)?.length || 0;
  const latinMatches = text.match(/[A-Za-z]/g)?.length || 0;
  return arabicMatches >= latinMatches;
}

export function buildPdfBlobFromText(opts: {
  title: string;
  url: string;
  metaLines: string[];
  bodyText: string;
}): Blob {
  const pageWidth = 1190;
  const pageHeight = 1684;
  const marginX = 72;
  const marginY = 76;
  const contentWidth = pageWidth - marginX * 2;
  const rtl = isMostlyArabic(`${opts.title} ${opts.bodyText.slice(0, 600)}`);

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = pageWidth;
  measureCanvas.height = pageHeight;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    return new Blob([`${opts.title}\n${opts.url}\n\n${opts.bodyText}`], { type: 'text/plain;charset=utf-8' });
  }

  mctx.font = '26px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif';
  const bodyLines = wrapLines(mctx, opts.bodyText || 'لا يوجد نص مستخرج', contentWidth);

  const lineHeight = 40;
  const headerBlockHeight = 195 + opts.metaLines.length * 32;
  const firstPageCapacity = Math.max(8, Math.floor((pageHeight - marginY * 2 - headerBlockHeight - 40) / lineHeight));
  const nextPageCapacity = Math.max(12, Math.floor((pageHeight - marginY * 2 - 40) / lineHeight));

  const pagesLines: string[][] = [];
  let cursor = 0;
  pagesLines.push(bodyLines.slice(0, firstPageCapacity));
  cursor += firstPageCapacity;
  while (cursor < bodyLines.length && pagesLines.length < 18) {
    pagesLines.push(bodyLines.slice(cursor, cursor + nextPageCapacity));
    cursor += nextPageCapacity;
  }

  const pageImages: Uint8Array[] = [];
  for (let p = 0; p < pagesLines.length; p++) {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageWidth, pageHeight);

    let y = marginY;
    if (p === 0) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(marginX, y, contentWidth, 4);
      y += 38;

      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 34px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif';
      const titleLines = wrapLines(ctx, opts.title || 'تصدير موقع ويب', contentWidth).slice(0, 2);
      for (const tl of titleLines) {
        ctx.fillText(tl, rtl ? pageWidth - marginX : marginX, y);
        y += 44;
      }

      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0284C7';
      ctx.font = '20px monospace';
      ctx.fillText(opts.url.slice(0, 95), marginX, y);
      y += 34;

      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '22px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif';
      for (const ml of opts.metaLines) {
        ctx.fillText(ml, rtl ? pageWidth - marginX : marginX, y);
        y += 30;
      }

      y += 10;
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(marginX, y, contentWidth, 2);
      y += 40;
    }

    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = rtl ? 'right' : 'left';
    ctx.fillStyle = '#1E293B';
    ctx.font = '26px "Cairo", "Segoe UI", Tahoma, Arial, sans-serif';

    for (const line of pagesLines[p]) {
      if (line) {
        ctx.fillText(line, rtl ? pageWidth - marginX : marginX, y);
      }
      y += lineHeight;
    }

    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '20px Arial, sans-serif';
    ctx.fillText(`${p + 1} / ${pagesLines.length}`, pageWidth / 2, pageHeight - 30);

    const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.86);
    pageImages.push(dataUrlToUint8Array(jpgDataUrl));
  }

  return assemblePdfFromJpegPages(pageImages, 595, 842);
}

function assemblePdfFromJpegPages(jpegs: Uint8Array[], ptWidth: number, ptHeight: number): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteOffset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteOffset += bytes.byteLength;
  };
  const pushStr = (s: string) => pushBytes(enc.encode(s));

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const pageObjIds: number[] = [];
  let nextObjId = 3; // 1 = Catalog, 2 = Pages

  const objectBuffers: { id: number; parts: (string | Uint8Array)[] }[] = [];

  for (let i = 0; i < jpegs.length; i++) {
    const imgId = nextObjId++;
    const contentId = nextObjId++;
    const pageId = nextObjId++;
    pageObjIds.push(pageId);

    const imgBytes = jpegs[i];
    objectBuffers.push({
      id: imgId,
      parts: [
        `<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.byteLength} >>\nstream\n`,
        imgBytes,
        '\nendstream',
      ],
    });

    const streamStr = `q ${ptWidth} 0 0 ${ptHeight} 0 0 cm /Im${i} Do Q\n`;
    objectBuffers.push({
      id: contentId,
      parts: [`<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream`],
    });

    objectBuffers.push({
      id: pageId,
      parts: [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptWidth} ${ptHeight}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      ],
    });
  }

  const allObjects: { id: number; parts: (string | Uint8Array)[] }[] = [
    { id: 1, parts: ['<< /Type /Catalog /Pages 2 0 R >>'] },
    { id: 2, parts: [`<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`] },
    ...objectBuffers,
  ];
  allObjects.sort((a, b) => a.id - b.id);

  for (const obj of allObjects) {
    offsets[obj.id] = byteOffset;
    pushStr(`${obj.id} 0 obj\n`);
    for (const part of obj.parts) {
      if (typeof part === 'string') pushStr(part);
      else pushBytes(part);
    }
    pushStr('\nendobj\n');
  }

  const xrefOffset = byteOffset;
  const totalObjs = allObjects.length + 1;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let id = 1; id < totalObjs; id++) {
    pushStr(`${String(offsets[id] || 0).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const blobParts: BlobPart[] = chunks.map((c) => new Uint8Array(c));
  return new Blob(blobParts, { type: 'application/pdf' });
}
