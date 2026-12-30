const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function formatNumerals(value: string | number, useArabic: boolean): string {
  const str = String(value);
  if (!useArabic) {
    return str.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
  }
  return str.replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

export function formatBytesCompact(bytes: number, useArabic: boolean): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return formatNumerals('0 B', useArabic);
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  const formatted = idx === 0 ? `${Math.round(val)} ${units[idx]}` : `${val.toFixed(1)} ${units[idx]}`;
  return formatNumerals(formatted, useArabic);
}
