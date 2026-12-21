export type Lang = 'en' | 'zh';

export function parseLang(value: string | null | undefined): Lang | null {
  if (value === 'en' || value === 'zh') return value;
  return null;
}

export function htmlLang(lang: Lang): string {
  return lang === 'zh' ? 'zh-CN' : 'en';
}

export function otherLang(lang: Lang): Lang {
  return lang === 'zh' ? 'en' : 'zh';
}
