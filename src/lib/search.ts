/** تطبيع النص العربي للبحث: إزالة التشكيل وتوحيد الحروف المتشابهة */
export function normalizeArabic(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function matchesQuery(text: string, query: string): boolean {
  const q = normalizeArabic(query)
  return q === '' || normalizeArabic(text).includes(q)
}
