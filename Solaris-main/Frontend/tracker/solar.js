export const SITE = { latitude: -23.4037081, longitude: -51.9822844, offset: -3 };
export const RAD = Math.PI / 180;
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const wrap = x => ((x % 360) + 360) % 360;
export const signedAngle = x => wrap(x + 180) - 180;
const sin = angle => Math.sin(angle * RAD);
const cos = angle => Math.cos(angle * RAD);

export function localNow(now = new Date()) {
  const local = new Date(now.getTime() + SITE.offset * 3_600_000);
  return {
    day: local.toISOString().slice(0, 10),
    minute: local.getUTCHours() * 60 + local.getUTCMinutes() + local.getUTCSeconds() / 60,
  };
}

export function clock(minutes) {
  const value = clamp(Math.round(minutes), 0, 1439);
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

// NOAA/Meeus apparent solar coordinates, with east-positive longitude.
export function solarPosition(day, minutes) {
  const utc = Date.parse(`${day}T00:00:00Z`) + (minutes - 60 * SITE.offset) * 60_000;
  const t = (utc / 86_400_000 + 2440587.5 - 2451545) / 36525;
  const meanLongitude = wrap(280.46646 + t * (36000.76983 + .0003032 * t));
  const anomaly = 357.52911 + t * (35999.05029 - .0001537 * t);
  const eccentricity = .016708634 - t * (.000042037 + .0000001267 * t);
  const center = sin(anomaly) * (1.914602 - t * (.004817 + .000014 * t))
    + sin(2 * anomaly) * (.019993 - .000101 * t) + sin(3 * anomaly) * .000289;
  const node = 125.04 - 1934.136 * t;
  const longitude = meanLongitude + center - .00569 - .00478 * sin(node);
  const obliquity = 23 + (26 + (21.448 - t * (46.815 + t * (.00059 - .001813 * t))) / 60) / 60
    + .00256 * cos(node);
  const declination = Math.asin(sin(obliquity) * sin(longitude)) / RAD;
  const y = Math.tan(obliquity * RAD / 2) ** 2;
  const equation = 4 / RAD * (y * sin(2 * meanLongitude) - 2 * eccentricity * sin(anomaly)
    + 4 * eccentricity * y * sin(anomaly) * cos(2 * meanLongitude)
    - .5 * y ** 2 * sin(4 * meanLongitude) - 1.25 * eccentricity ** 2 * sin(2 * anomaly));
  const solarMinutes = minutes + equation + 4 * SITE.longitude - 60 * SITE.offset;
  const hourAngle = signedAngle(solarMinutes / 4 - 180);
  const north = sin(declination) * cos(SITE.latitude)
    - cos(declination) * cos(hourAngle) * sin(SITE.latitude);
  const east = -cos(declination) * sin(hourAngle);
  const up = sin(SITE.latitude) * sin(declination) + cos(SITE.latitude) * cos(declination) * cos(hourAngle);
  const geometric = Math.asin(clamp(up, -1, 1)) / RAD;
  const azimuth = wrap(Math.atan2(east, north) / RAD);
  const elevation = geometric + atmosphericRefraction(geometric);
  return { azimuth, elevation, geometric, above: geometric >= -.833, solarMinutes };
}

function atmosphericRefraction(elevation) {
  if (elevation > 85) return 0;
  const tangent = Math.tan(elevation * RAD);
  if (elevation > 5) return (58.1 / tangent - .07 / tangent ** 3 + .000086 / tangent ** 5) / 3600;
  if (elevation >= -.575) {
    return (1735 + elevation * (-518.2 + elevation * (103.4 + elevation * (-12.79 + elevation * .711)))) / 3600;
  }
  return -20.774 / tangent / 3600;
}

function findTime(day, start, end, isAfter) {
  for (let step = 0; step < 16; step++) {
    const middle = (start + end) / 2;
    if (isAfter(solarPosition(day, middle))) end = middle;
    else start = middle;
  }
  return (start + end) / 2;
}

export function dayEvents(day) {
  const noon = findTime(day, 0, 1440, sun => sun.solarMinutes >= 720);
  return {
    sunrise: findTime(day, 0, noon, sun => sun.above),
    noon,
    sunset: findTime(day, noon, 1440, sun => !sun.above),
  };
}

export function cardinal(azimuth) {
  return ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(azimuth / 45) % 8];
}
