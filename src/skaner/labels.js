// Z hause-scanner: typy mebli i etykiety z Space Setup.
import { J } from '../jezyk.js';

export const FURNITURE_TYPES = {
  table:    { name: J('Stół', 'Table'),            color: '#c8915a', size: [1.4, 0.8, 0.75] },
  desk:     { name: J('Biurko', 'Desk'),          color: '#b07a4a', size: [1.2, 0.6, 0.75] },
  couch:    { name: J('Kanapa', 'Couch'),          color: '#6c8ebf', size: [2.0, 0.9, 0.85] },
  armchair: { name: J('Fotel', 'Armchair'),           color: '#7f9fcf', size: [0.85, 0.85, 0.9] },
  chair:    { name: J('Krzesło', 'Chair'),         color: '#a3845c', size: [0.45, 0.5, 0.9] },
  bed:      { name: J('Łóżko', 'Bed'),           color: '#9b7fc4', size: [1.6, 2.0, 0.45] },
  wardrobe: { name: J('Szafa', 'Wardrobe'),           color: '#8d6e52', size: [1.0, 0.6, 2.0] },
  storage:  { name: J('Szafka / komoda', 'Cabinet'), color: '#a07855', size: [1.0, 0.45, 0.85] },
  shelf:    { name: J('Regał', 'Shelf'),           color: '#94704f', size: [0.8, 0.3, 1.9] },
  screen:   { name: J('Telewizor / ekran', 'TV / screen'), color: '#3a3f47', size: [1.2, 0.1, 0.7] },
  lamp:     { name: J('Lampa', 'Lamp'),           color: '#e8c547', size: [0.4, 0.4, 1.6] },
  plant:    { name: J('Roślina', 'Plant'),         color: '#5fa35f', size: [0.4, 0.4, 1.0] },
  fridge:   { name: J('Lodówka', 'Fridge'),         color: '#d9dde3', size: [0.6, 0.65, 1.85] },
  washer:   { name: J('Pralka', 'Washing machine'),          color: '#cfd6de', size: [0.6, 0.6, 0.85] },
  kitchen:  { name: J('Zabudowa kuchenna', 'Kitchen units'), color: '#b9a28a', size: [2.4, 0.6, 0.9] },
  rug:      { name: J('Dywan', 'Rug'),           color: '#c9b79c', size: [2.0, 1.4, 0.01] },
  other:    { name: J('Inny przedmiot', 'Other object'),  color: '#9aa0a6', size: [0.6, 0.6, 0.6] },
};

export const TYPE_KEYS = Object.keys(FURNITURE_TYPES);

/** Normalizuje etykietę z WebXR ("COUCH", "wall_art", "door frame") do postaci "couch", "wall art", "door frame". */
export function normalizeLabel(label) {
  return String(label || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

const STRUCTURE = new Set(['floor', 'ceiling', 'wall', 'wall face', 'invisible wall face', 'inner wall face', 'global mesh', 'wall art', 'door', 'door frame', 'window', 'window frame', 'opening']);

export function isStructureLabel(label) {
  return STRUCTURE.has(normalizeLabel(label));
}

export function isWallLabel(label) {
  const l = normalizeLabel(label);
  return l === 'wall' || l === 'wall face' || l === 'invisible wall face' || l === 'inner wall face';
}

export function isDoorLabel(label) {
  const l = normalizeLabel(label);
  return l === 'door' || l === 'door frame' || l === 'opening';
}

export function isWindowLabel(label) {
  const l = normalizeLabel(label);
  return l === 'window' || l === 'window frame';
}

/** Mapuje etykietę Questa na typ mebla w aplikacji. */
export function labelToType(label) {
  const l = normalizeLabel(label);
  switch (l) {
    case 'table': return 'table';
    case 'desk': return 'desk';
    case 'couch': case 'sofa': return 'couch';
    case 'chair': return 'chair';
    case 'bed': return 'bed';
    case 'storage': case 'cabinet': return 'storage';
    case 'shelf': case 'bookshelf': return 'shelf';
    case 'screen': case 'tv': return 'screen';
    case 'lamp': return 'lamp';
    case 'plant': return 'plant';
    default: return 'other';
  }
}

export function typeName(type) {
  return (FURNITURE_TYPES[type] || FURNITURE_TYPES.other).name;
}

export function typeColor(type) {
  return (FURNITURE_TYPES[type] || FURNITURE_TYPES.other).color;
}
