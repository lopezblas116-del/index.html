// ICONOS: una sola familia de trazos para todo el juego. El emoji de celular
// es la cara de un teclado, no la de un mundo — aquí cada acción tiene su
// glifo dibujado, del mismo grosor y el mismo acento que la brújula.
export const ICON_PATHS = {
  captain: '<circle cx="12" cy="7" r="3.2"/><path d="M5 20v-1.6a7 7 0 0 1 14 0V20z"/>',
  radio: '<rect x="4" y="7" width="16" height="12" rx="2"/><path d="m7 7 10-4M7 11h6m-6 4h3m8-3v4"/><circle cx="17.5" cy="15" r=".7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18M5.5 6.5h13m-13 11h13"/>',
  news: '<path d="M5 4h14v16H5zM8 8h8M8 12h8m-8 4h5"/>',
  chat: '<path d="M4 5h16v12h-9l-5 3v-3H4z"/><path d="M8 10h8m-8 3h5"/>',
  boards: '<path d="M4 4h16v16H4zM4 10h16M10 4v16"/>',
  arena: '<path d="m4 4 16 16M20 4 4 20"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  chest: '<path d="M4 9h16v11H4zM3 6h18v4H3zM12 10v10m-2-6h4"/>',
  more: '<path d="M12 3 4 7v5c0 5 4 8 8 9 4-1 8-4 8-9V7z"/><path d="M12 8v5m0 3h.01"/>',
  equipment: '<path d="m14 4 6 6-3 3-6-6m-2 2-6 8a2 2 0 0 0 3 3l8-6M5 5l2-2 4 4-2 2z"/>',
  bounty: '<path d="M12 3 4 7v5c0 5 4 8 8 9 4-1 8-4 8-9V7z"/><path d="m9 12 2 2 4-5"/>',
  archaeology: '<path d="M4 4h16v16H4zM8 8h8m-8 4h8m-8 4h5"/>',
  codex: '<path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zM8 3v16m12-8H8"/>',
  // ── la familia del jugador: creación, acciones, estados ──
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="15.5" cy="8.5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="8.5" cy="15.5" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/>',
  gear: '<circle cx="12" cy="12" r="3.4"/><path d="M12 2.5v2.8M12 18.7v2.8M2.5 12h2.8M18.7 12h2.8M5.2 5.2l2 2M16.8 16.8l2 2M18.8 5.2l-2 2M7.2 16.8l-2 2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.1a2.7 2.7 0 1 1 3.8 2.5c-.8.4-1.2 1-1.2 2M12 17h.01"/>',
  anchor: '<circle cx="12" cy="5" r="2.3"/><path d="M12 7.3V20M5 13a7 7 0 0 0 14 0M5 13H3m18 0h-2M9 9.5h6"/>',
  skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.2 4.3 3 5.3V19h8v-3.7c1.8-1 3-2.7 3-5.3a7 7 0 0 0-7-7z"/><circle cx="9.3" cy="10.8" r="1.35"/><circle cx="14.7" cy="10.8" r="1.35"/><path d="M10 19v2m4-2v2m-2-2v-1"/>',
  mist: '<path d="M4 9h13a2.6 2.6 0 1 0-2.6-2.6M3 13h16M5.5 17h9"/>',
  dove: '<path d="M3.5 18c6.5.3 12-3 16.5-13-4 .8-6.4 2.2-8.4 5.3-2.8-.6-5.4.7-6.8 3.6z"/><path d="m11.6 10.3-3.8 4.9"/>',
  sword: '<path d="m18.5 3 2.5 2.5L11 15.5 8.5 13zM8.5 13 4 17.5 6.5 20l4.5-4.5M4 20l-1-1"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M9 8.5h6M9 12h6M9 15.5h6"/>',
  star: '<path d="m12 3.2 2.5 5.3 5.8.8-4.3 4 1.1 5.8L12 16.3l-5.1 2.8 1.1-5.8-4.3-4 5.8-.8z"/>',
  rings: '<circle cx="9" cy="12" r="4.6"/><circle cx="15" cy="12" r="4.6"/>',
  scroll: '<path d="M6.5 4H17a2 2 0 0 1 2 2v13a1.5 1.5 0 0 1-1.5 1.5H7A2.5 2.5 0 0 1 4.5 18V6.5A2.5 2.5 0 0 1 7 4z"/><path d="M8.5 8.5h7m-7 3.5h7m-7 3.5h4.5"/>',
  fire: '<path d="M12 3c1.2 3-2 4.6-2 7.2a2.9 2.9 0 0 0 5.7.5C17.2 12 18 10.6 18 9.2c2 2.4 2.6 4.9 1.6 7.3A8 8 0 1 1 6.5 12C6.5 9 9 6.4 12 3z"/>',
  crown: '<path d="M4 8.5l4 3 4-6 4 6 4-3-1.6 9.5H5.6zM6.5 21h11"/>',
  bolt: '<path d="M13 2.5 5.5 13H11l-1.8 8.5L19 10.5h-5.5z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.1 5.5-5.5 2.1 2.1-5.5z"/>',
  shield: '<path d="M12 3 5 5.8v5.4c0 5 3 8.2 7 9.8 4-1.6 7-4.8 7-9.8V5.8z"/>',
  bit: '<path d="M7 4h7a5 5 0 0 1 3.4 8.7A5 5 0 0 1 14 20H7zM7 4v16m3-16v7h4.5m-1.5 9v-7"/>'+
       '<path d="M12 10.5h1.8a1.8 1.8 0 0 0 0-3.6M13.6 16.4a1.9 1.9 0 0 0 0-3.8h-1.8"/>', // la B del linaje: una vida entera (modo Bit)
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  candle: '<path d="M10 9.5h4V21h-4z"/><path d="M12 2.8c1.6 1.9 2.3 3.1 2.3 4.1a2.3 2.3 0 0 1-4.6 0c0-1 .7-2.2 2.3-4.1z"/>',
  mug: '<path d="M5.5 6.5h9V19a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2zM14.5 9h2.3a2.6 2.6 0 0 1 0 5.2h-2.3"/><path d="M8 6.5C8 5.2 9 4.4 10.5 4.4"/>',
  flex: '<path d="M6.5 10v4M17.5 10v4M3.5 9v6M20.5 9v6M6.5 12h11M3.5 12h3M17.5 12h3"/>',
  ship: '<path d="M4.5 15h15l-2.4 4.5H6.9z"/><path d="M12 15V3.8l6 8.2h-6M12 6H6.5L12 12"/>',
  wave: '<path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  walk: '<circle cx="13" cy="5" r="2.2"/><path d="M10 21l2.4-6L10 12l1-4.5L14 10l3 .8M9.5 8 7 11l2.6 1M12.4 15l3.6 2 1 3.5"/>'
};
// el mismo trazo para todos: una familia se reconoce de un golpe, no 12 estilos
export function svgIcon(name, extraClass = "") {
  return `<svg class="nautical-icon${extraClass ? " " + extraClass : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_PATHS[name] || ICON_PATHS.more}</svg>`;
}
