import { Resvg } from '@resvg/resvg-js';

export function svgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica' },
  });
  return Buffer.from(resvg.render().asPng());
}

export function renderCardPng(svg: string): Buffer {
  return svgToPng(svg);
}
