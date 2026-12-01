import { clamp, RAD, signedAngle, wrap } from './solar.js';

export const TOLERANCE = 35;
export const STEP = 1;
export const LOOP_MS = 100;
export const INITIAL_ANGLES = { base: 90, vertical: 45 };
// Clearance measured between the moving plate and the base STL.
export const MIN_PANEL_ELEVATION = 19;
export const baseAzimuth = base => wrap(90 - base);
export const panelElevation = command => Math.max(MIN_PANEL_ELEVATION, command);

export function readVirtualLdrs(angles, sun) {
  if (!sun.above) return [14, 14, 14, 14];

  // Idealized differential response of the four LDRs around the shade divider.
  const offsetH = signedAngle(sun.azimuth - baseAzimuth(angles.base));
  const offsetV = sun.elevation - panelElevation(angles.vertical);
  const strength = clamp(.77 + sun.elevation / 130, .77, 1);
  const h = 185 * clamp(-offsetH / 26, -1, 1) * strength;
  const v = 185 * clamp(offsetV / 26, -1, 1) * strength;
  const center = 445 + 160 * Math.max(0, Math.cos(offsetH * RAD) * Math.cos(offsetV * RAD));
  return [center + h + v, center - h + v, center + h - v, center - h - v]
    .map(value => Math.round(clamp(value, 0, 1023)));
}

export function ldrErrors([se, sd, ie, id]) {
  return {
    horizontal: Math.trunc((se + ie) / 2) - Math.trunc((sd + id) / 2),
    vertical: Math.trunc((se + sd) / 2) - Math.trunc((ie + id) / 2),
  };
}

export function trackerStep(angles, readings, mode) {
  const error = ldrErrors(readings);
  const base = angles.base + (Math.abs(error.horizontal) > TOLERANCE ? STEP * Math.sign(error.horizontal) : 0);
  const vertical = angles.vertical + (Math.abs(error.vertical) > TOLERANCE ? STEP * Math.sign(error.vertical) : 0);
  return { base: mode === 'full' ? wrap(base) : clamp(base, 0, 180), vertical: clamp(vertical, 0, 90) };
}

export function followSun(angles, sun, mode, steps = 1) {
  for (let index = 0; index < steps; index++) {
    const next = trackerStep(angles, readVirtualLdrs(angles, sun), mode);
    if (next.base === angles.base && next.vertical === angles.vertical) break;
    angles = next;
  }
  return angles;
}
