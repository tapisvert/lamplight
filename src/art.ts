// Small silhouettes, 24 by 24, drawn in the current colour.
const PATHS: { [name: string]: string } = {
  moth: '<path d="M12 6c1 0 1.3 1 1.3 2.200C15 5 19 3.500 21.500 5c.8 4-1.500 7-5 7.600 2 1 2.500 3.800 1 5.900-2.600.2-4.500-1.500-5.500-4-1 2.500-2.900 4.200-5.500 4-1.500-2.100-1-4.900 1-5.900C4 12 1.700 9 2.500 5 5 3.500 9 5 10.700 8.200 10.700 7 11 6 12 6z"/>',
  fox: '<path d="M3 3l5.500 4h7L21 3v8.500c0 2-2 3.500-4 5L12 21l-5-4.500c-2-1.500-4-3-4-5zM8 12l2.500 1.500L8.500 14zM16 12l-2.500 1.500 2 .5z" fill-rule="evenodd"/>',
  crow: '<path d="M2 9l4-3c2-2 5-2 7 0l9 9-5-.5L20 19l-6-2-1 4h-1.500l.3-4C7.500 17 5 14 5.500 10zM7.500 8a.9.9 0 101.800 0 .9.9 0 00-1.800 0z" fill-rule="evenodd"/>',
  echo: '<g fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><path d="M5 9.500v5M9 7c1.600 3 1.600 7 0 10M13 5c2.700 4.300 2.700 9.700 0 14M17 3c3.800 5.600 3.800 12.400 0 18"/></g>',
  wisp: '<path d="M12.500 2c1 4 5.500 6 5.500 11.500C18 18 15.500 21.500 12 21.500S6 18.500 6 14.500c0-2.500 1.500-4 2.500-5.500.3 1.500 1 2.500 2 3 .5-3.500.5-7 2-10zM12 14.500a2.600 2.600 0 100 5.200 2.600 2.600 0 000-5.200z" fill-rule="evenodd"/>',
  gust: '<g fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><path d="M2 9h12c4 0 4-5.500.5-5.500-1.700 0-2.500 1.200-2.500 2.200M2 13h17c4 0 3.500 5 .3 5-1.300 0-2-.8-2-1.700M4 17h8c3 0 2.800 4.200.2 4.200"/></g>',
  hound: '<path d="M4 2l4 4h8l4-4 1 9-3 3v4l-4 4h-4l-4-4v-4l-3-3zM7.500 10l3 1.200-2.500 1zM16.500 10l-3 1.200 2.500 1zM10 16h4l-2 2.500z" fill-rule="evenodd"/>',
  child: '<path d="M12 3a3.500 3.500 0 110 7 3.500 3.500 0 010-7zM8.500 11.500h7L18 19h-3v3H9v-3H6z"/>',
  baker: '<path d="M7 8.500C3.500 8 4 3 8 3.500c1.500-2.500 6.500-2.500 8 0C20 3 20.500 8 17 8.500V12H7zM8 13.500h8c0 3-1.500 5-4 5s-4-2-4-5zM5 22c.5-2 2.500-3 4.500-3h5c2 0 4 1 4.500 3z"/>',
  fog: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M4 7c2.700-2 5.300 2 8 0s5.300 2 8 0M4 12c2.700-2 5.300 2 8 0s5.300 2 8 0M4 17c2.700-2 5.300 2 8 0s5.300 2 8 0"/></g>',
};

export function art(name: string): SVGElement {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGElement;
  e.setAttribute('viewBox', '0 0 24 24');
  e.setAttribute('fill', 'currentColor');
  e.setAttribute('aria-hidden', 'true');
  // Only the constants above ever get here.
  e.innerHTML = PATHS[name] ?? PATHS.fog;
  return e;
}
