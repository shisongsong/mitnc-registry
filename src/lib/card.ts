import { Resvg } from '@resvg/resvg-js';
import { fileURLToPath } from 'node:url';

const ANTON_FONT = fileURLToPath(new URL('../../public/fonts/Anton-Regular.ttf', import.meta.url));

export function svgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: { fontFiles: [ANTON_FONT], loadSystemFonts: true, defaultFontFamily: 'Helvetica' },
  });
  return Buffer.from(resvg.render().asPng());
}

export function renderCardPng(svg: string): Buffer {
  return svgToPng(svg);
}
