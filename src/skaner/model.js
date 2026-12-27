// Model pokoju ze skanu (skrót z hause-scanner: model.js): obrys, drzwi, okna i bryły mebli.
import { FURNITURE_TYPES, typeName, typeColor } from './labels.js';
import { ensurePositive } from './geometry.js';

export const uid = (p = 'id') => `${p}_${(globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)).slice(0, 8)}`;
export function createRoom(o = {}) { return { id: uid('room'), name: o.name || 'Pokój', transform: { x: 0, z: 0, rot: 0 }, height: o.height ?? 2.6, outline: ensurePositive(o.outline), openings: [], furniture: [], scan: o.scan || {} }; }
export function createFurniture(o = {}) {
  const type = o.type || 'other', d = (FURNITURE_TYPES[type] || FURNITURE_TYPES.other).size;
  return { id: uid('f'), name: o.name || typeName(type), type, shape: o.shape || 'box', x: o.x ?? 0, z: o.z ?? 0, y: o.y ?? 0, rot: o.rot ?? 0, w: o.w ?? d[0], d: o.d ?? d[1], h: o.h ?? d[2], color: o.color || typeColor(type), hidden: false, verified: true, sourceLabel: o.sourceLabel || null };
}
export function createOpening(o = {}) { return { id: uid('op'), type: o.type || 'door', edge: o.edge ?? 0, offset: o.offset ?? 0, width: o.width ?? 0.9, height: o.height ?? 2, sill: o.sill ?? 0 }; }
export const snapshotScanned = (f) => ({ x: f.x, z: f.z, y: f.y, rot: f.rot, w: f.w, d: f.d, h: f.h });
