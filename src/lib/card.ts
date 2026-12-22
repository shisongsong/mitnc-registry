import { Resvg } from '@resvg/resvg-js';
import { fileURLToPath } from 'node:url';

const fontFile = (name: string) => fileURLToPath(new URL(`../../public/fonts/${name}`, import.meta.url));
const CARD_FONTS = ['Anton-Regular.ttf', 'IBMPlexMono-Regular.ttf', 'IBMPlexMono-SemiBold.ttf'].map(fontFile);

export function svgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: { fontFiles: CARD_FONTS, loadSystemFonts: true, defaultFontFamily: 'Helvetica' },
  });
  return Buffer.from(resvg.render().asPng());
}

export function renderCardPng(svg: string): Buffer {
  return svgToPng(svg);
}
