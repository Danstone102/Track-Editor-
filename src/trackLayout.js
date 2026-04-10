/**
 * Track layout JSON — shared contract for this editor and future Three.js games.
 * version: 1 — array of placed pieces with TRS (Three.js: radians for rotation YXZ order).
 */

export const LAYOUT_VERSION = 1;

/** @typedef {'straight' | 'curve45' | 'curve90'} PieceType */

/**
 * Optional GLB path under public/ when you export meshes from Blender.
 * Placeholders use no asset until you add files under public/track-pieces/.
 */
export const PIECE_DEFAULTS = {
  straight: { label: "Straight", color: 0x3d9e5c, asset: "track-pieces/straight.glb" },
  curve45: { label: "Curve 45°", color: 0x3b6ea5, asset: "track-pieces/curve45.glb" },
  curve90: { label: "Curve 90°", color: 0xc98a2e, asset: "track-pieces/curve90.glb" },
};

/**
 * @param {string} name
 * @param {Array<{ id: string, type: PieceType, position: [number,number,number], rotation: [number,number,number], scale: [number,number,number], asset?: string }>} pieces
 */
export function createLayoutDocument(name, pieces) {
  return {
    version: LAYOUT_VERSION,
    name: name || "Untitled",
    pieces,
  };
}

export function validateLayout(data) {
  if (!data || typeof data !== "object") return "Invalid JSON";
  if (data.version !== 1) return `Unsupported version: ${data.version}`;
  if (!Array.isArray(data.pieces)) return "Missing pieces array";
  for (const p of data.pieces) {
    if (!p.id || !p.type) return "Piece missing id or type";
    if (!PIECE_DEFAULTS[p.type]) return `Unknown type: ${p.type}`;
  }
  return null;
}
