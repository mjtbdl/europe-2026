/* Europe 2026: the signs on the keys, 22 x 22, one colour */
'use strict';

const SIGN = {
  news: '<path d="M3 3h13v13.5A2.5 2.5 0 0 0 18.5 19h-13A2.5 2.5 0 0 1 3 16.5zM17.3 7H20v9.5a1.35 1.35 0 0 1-2.7 0z" fill="currentColor"/>',
  army: '<path d="M11 1.8 19 4.6v6.1c0 4.7-3.3 7.9-8 9.7-4.7-1.8-8-5-8-9.7V4.6z" fill="currentColor"/>',
  dipl: '<path d="M2 3.5h11.5v8H7.8L4.6 14.4v-2.9H2z" fill="currentColor"/><path d="M15.3 7.6H20v8h-2.5v2.9l-3.3-2.9H9.4v-2.3h5.9z" fill="currentColor"/>',
  econ: '<path d="M2.6 12.2h4.1v7H2.6zM8.95 7.8h4.1v11.4h-4.1zM15.3 2.8h4.1v16.4h-4.1z" fill="currentColor"/>',
  poli: '<path d="M11 1.8 20 6.6v1.9H2V6.6zM3.9 10h2.7v6H3.9zM9.65 10h2.7v6h-2.7zM15.4 10h2.7v6h-2.7zM2 17.3h18v2.4H2z" fill="currentColor"/>',
  map: '<path d="M11 2.2 20.4 7 11 11.8 1.6 7z" fill="currentColor"/><path d="M1.6 11 11 15.8 20.4 11M1.6 15 11 19.8 20.4 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  front: '<path d="M2.6 2.6 5.6 3.2 14.6 12.2 12.2 14.6 3.2 5.6zM19.4 2.6 16.4 3.2 7.4 12.2 9.8 14.6 18.8 5.6z" fill="currentColor"/><path d="M10.9 16.6 16.6 10.9M11.1 16.6 5.4 10.9M14.6 14.6 18.6 18.6M7.4 14.6 3.4 18.6" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  goal: '<path d="M5 19.5V3.5M5 4.5h11.5l-2.6 3.8 2.6 3.7H5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  pause: '<path d="M5.5 3.5h4v15h-4zM12.5 3.5h4v15h-4z" fill="currentColor"/>',
  play: '<path d="M5.5 2.8 18.6 11 5.5 19.2z" fill="currentColor"/>',
  pen: '<path d="M4 18l1-4.2L14.6 4.2a1.6 1.6 0 0 1 2.3 0l.9.9a1.6 1.6 0 0 1 0 2.3L8.2 17z M12.8 6l3.2 3.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  x: '<path d="M4 4l14 14M18 4 4 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  back: '<path d="M13.5 4 6.5 11l7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  back: '<path d="M12 4l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  next: '<path d="M8 4l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  sel: '<path d="M3 3h4M10 3h4M17 3h2v3M19 9v3M3 6v4M3 13v4M3 19h4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M9.5 9.5 20 13.3l-4.6 1.9-1.9 4.6z" fill="currentColor"/>',
  eye: '<path d="M1.5 11C4 6.600 7.300 4.500 11 4.500s7 2.100 9.500 6.500c-2.500 4.400-5.800 6.500-9.500 6.500S4 15.400 1.500 11z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="11" cy="11" r="3.2" fill="currentColor"/>',
  home: '<path d="M11 2.2 20.5 10h-2.700v9.3h-4.6v-5.5H8.800v5.5H4.2V10H1.5z" fill="currentColor"/>',
  plus: '<path d="M11 4v14M4 11h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  minus: '<path d="M4 11h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
};
const sign = (k, cls = '') => `<svg viewBox="0 0 22 22" class="${cls}" aria-hidden="true">${SIGN[k]}</svg>`;
