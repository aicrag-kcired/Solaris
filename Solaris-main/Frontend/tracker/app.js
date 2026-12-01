import { cardinal, clamp, clock, dayEvents, localNow, solarPosition } from './solar.js';
import { followSun, INITIAL_ANGLES, ldrErrors, LOOP_MS, panelElevation, readVirtualLdrs, TOLERANCE } from './tracker.js';

const el = id => document.getElementById(id);
const chart = el('chart');
const chartContext = chart.getContext('2d');
const stage = el('scene').parentElement;
const degrees = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const state = { ...localNow(), live: true, playing: false, mode: 'full', angles: { ...INITIAL_ANGLES } };
const eventKeys = ['sunrise', 'noon', 'sunset'];
let world;
let sun;
let events;
let dailyTrack;
let lastPlotMinute;
let lastTick = performance.now();

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function calculateTrack() {
  events = dayEvents(state.day);
  dailyTrack = Array.from({ length: 73 }, (_, index) => {
    const minute = events.sunrise + (events.sunset - events.sunrise) * index / 72;
    return { ...solarPosition(state.day, minute), minute };
  });
  for (const key of eventKeys) setText(el(key).querySelector('strong'), clock(events[key]));
}

function paintChart() {
  if (!dailyTrack) return;
  const rect = chart.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const metrics = { w: rect.width, h: rect.height, ground: rect.height - 10 };
  const pixelW = Math.round(metrics.w * ratio);
  const pixelH = Math.round(metrics.h * ratio);
  if (chart.width !== pixelW || chart.height !== pixelH) {
    chart.width = pixelW;
    chart.height = pixelH;
  }
  const context = chartContext;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, metrics.w, metrics.h);
  const x = minutes => 7 + (metrics.w - 14) * minutes / 1439;
  const y = elevation => metrics.ground - Math.max(0, elevation) / 90 * 41;
  context.strokeStyle = '#303c49';
  context.lineWidth = 1;
  context.beginPath();
  for (const minute of [0, 360, 720, 1080, 1439]) {
    context.moveTo(x(minute), 7);
    context.lineTo(x(minute), metrics.ground);
  }
  context.stroke();
  context.beginPath();
  context.moveTo(x(events.sunrise), metrics.ground);
  for (const point of dailyTrack) context.lineTo(x(point.minute), y(point.elevation));
  context.lineTo(x(events.sunset), metrics.ground);
  const fill = context.createLinearGradient(0, 10, 0, metrics.ground);
  fill.addColorStop(0, '#ffcc6978');
  fill.addColorStop(1, '#efae4a0c');
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = '#f1b858';
  context.lineWidth = 1.5;
  context.stroke();
  context.strokeStyle = '#ffcf7280';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x(state.minute), y(sun.elevation));
  context.lineTo(x(state.minute), metrics.ground);
  context.stroke();
  if (sun.above) {
    context.fillStyle = '#ffde91';
    context.beginPath();
    context.arc(x(state.minute), y(sun.elevation), 3.8, 0, Math.PI * 2);
    context.fill();
  }
  lastPlotMinute = Math.round(state.minute);
}

function syncControls() {
  el('live').setAttribute('aria-pressed', String(state.live));
  el('manual').setAttribute('aria-pressed', String(!state.live));
  for (const id of ['date', 'time', 'slider']) el(id).disabled = state.live;
  const play = el('play');
  play.setAttribute('aria-pressed', String(state.playing));
  play.innerHTML = state.playing ? '<span aria-hidden="true">Ⅱ</span> Pausar dia' : '<span aria-hidden="true">▶</span> Reproduzir dia';
  for (const name of ['full', 'firmware']) el(name).setAttribute('aria-pressed', String(name === state.mode));
  el('base-max').textContent = state.mode === 'full' ? '360°' : '180°';
  el('base-meter').max = state.mode === 'full' ? 360 : 180;
}

function syncClock() {
  const display = clock(state.minute);
  if (el('date').value !== state.day) el('date').value = state.day;
  if (el('time').value !== display) el('time').value = display;
  const slider = el('slider');
  const minute = String(clamp(Math.round(state.minute), 0, 1439));
  if (slider.value !== minute) slider.value = minute;
  slider.style.setProperty('--progress', `${state.minute / 1439 * 100}%`);
  slider.setAttribute('aria-valuetext', display);
}

function refresh(steps, dayChanged = false) {
  if (dayChanged || !dailyTrack) calculateTrack();
  sun = solarPosition(state.day, state.minute);
  state.angles = followSun(state.angles, sun, state.mode, steps);
  const values = readVirtualLdrs(state.angles, sun);
  const errors = ldrErrors(values);
  const actualElevation = panelElevation(state.angles.vertical);
  const clearanceLimited = actualElevation > state.angles.vertical;
  const baseLimited = state.mode !== 'full' && ((state.angles.base === 0 && errors.horizontal < -TOLERANCE) || (state.angles.base === 180 && errors.horizontal > TOLERANCE));
  const tiltLimited = (state.angles.vertical === 0 && errors.vertical < -TOLERANCE) || (state.angles.vertical === 90 && errors.vertical > TOLERANCE);
  let status;
  if (!sun.above) status = 'Sem luz solar direta. Os servos mantêm a posição.';
  else if (clearanceLimited) status = `A placa para em ${actualElevation}° para manter a folga com a base.`;
  else if (baseLimited || tiltLimited) status = `${baseLimited ? 'Base' : 'Inclinação'} no limite do curso.`;
  else if (Math.abs(errors.horizontal) > TOLERANCE || Math.abs(errors.vertical) > TOLERANCE) status = 'Corrigindo a diferença entre os sensores.';
  else status = 'Diferença de luz dentro da tolerância dos LDRs.';

  const sky = sun.above && sun.elevation >= 10 ? 'day' : sun.elevation > -8 ? 'twilight' : 'night';
  stage.dataset.sky = sky;
  setText(el('sky-label'), sun.above ? '☀  Acima do horizonte' : '◔  Abaixo do horizonte');
  setText(el('azimuth'), `${degrees.format(sun.azimuth >= 359.95 ? 0 : sun.azimuth)}°`);
  setText(el('azimuth-side'), `${cardinal(sun.azimuth)} · a partir do norte`);
  setText(el('elevation'), `${degrees.format(sun.elevation)}°`);
  setText(el('base-angle'), `${state.angles.base}°`);
  setText(el('vertical-angle'), `${state.angles.vertical}°`);
  const panelAngle = el('panel-angle');
  panelAngle.hidden = !clearanceLimited;
  if (clearanceLimited) setText(panelAngle, `Placa a ${actualElevation}°`);
  el('base-meter').value = state.angles.base;
  el('vertical-meter').value = state.angles.vertical;
  setText(el('tracker-status'), status);
  values.forEach((value, index) => setText(el(`ldr-${index}`), String(value)));
  el('camera-sun').disabled = !sun.above || !world;
  world?.setSun(sun, dayChanged ? dailyTrack : undefined);
  world?.setTracker(state.angles);
  syncClock();
  if (dayChanged || lastPlotMinute !== Math.round(state.minute)) paintChart();
}

function setManual(minute, day = state.day) {
  const changed = state.day !== day;
  Object.assign(state, { day, minute: clamp(minute, 0, 1439), live: false, playing: false });
  syncControls();
  refresh(185, changed);
}

function setLive() {
  const now = localNow();
  const changed = state.day !== now.day;
  Object.assign(state, { ...now, live: true, playing: false });
  syncControls();
  refresh(1, changed);
}

function togglePlayback() {
  const playing = state.playing;
  if (state.live || state.minute >= 1439) state.minute = 0;
  Object.assign(state, { playing: !playing, live: false });
  lastTick = performance.now();
  syncControls();
  refresh(185);
}

el('slider').addEventListener('input', event => setManual(Number(event.target.value)));
el('time').addEventListener('input', event => {
  if (!event.target.validity.valid) return;
  const [hour, minute] = event.target.value.split(':').map(Number);
  setManual(hour * 60 + minute);
});
el('date').addEventListener('input', event => {
  if (event.target.validity.valid) setManual(state.minute, event.target.value);
});
el('play').addEventListener('click', togglePlayback);
el('manual').addEventListener('click', () => { if (state.live || state.playing) setManual(state.minute); });
el('live').addEventListener('click', () => { if (!state.live) setLive(); });
for (const key of eventKeys) el(key).addEventListener('click', () => setManual(events[key]));
for (const mode of ['full', 'firmware']) el(mode).addEventListener('click', () => {
  if (mode === state.mode) return;
  state.mode = mode;
  state.angles = { ...INITIAL_ANGLES };
  syncControls();
  refresh(state.live ? 1 : 185);
});

el('camera-home').addEventListener('click', () => world?.home());
el('camera-in').addEventListener('click', () => world?.zoom(.82));
el('camera-out').addEventListener('click', () => world?.zoom(1.22));
el('camera-sun').addEventListener('click', () => world?.aimAtSun());
el('about-open').addEventListener('click', () => el('about').showModal());
el('about').addEventListener('click', event => {
  if (event.target !== el('about')) return;
  const { left, right, top, bottom } = el('about').getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) el('about').close();
});

syncControls();
refresh(1, true);
new ResizeObserver(paintChart).observe(chart);
setInterval(() => {
  const tick = performance.now();
  const elapsed = tick - lastTick;
  lastTick = tick;
  if (state.live) {
    const now = localNow();
    const changed = state.day !== now.day;
    Object.assign(state, now);
    refresh(1, changed);
  } else if (state.playing) {
    state.minute = Math.min(1439, state.minute + Math.min(elapsed, 250) * .032);
    if (state.minute >= 1439) {
      state.playing = false;
      syncControls();
    }
    refresh(48);
  }
}, LOOP_MS);

function showSceneProblem(message) {
  el('scene-message').textContent = message;
  for (const id of ['camera-home', 'camera-in', 'camera-out', 'camera-sun']) el(id).disabled = true;
}

try {
  const { createWorld } = await import('./world.js');
  world = await createWorld(el('scene'), el('north-arrow'), error => {
    if (error) {
      console.error(error);
      showSceneProblem('O modelo 3D não carregou. As leituras solares continuam disponíveis.');
    } else el('scene-message').hidden = true;
  });
  world.setSun(sun, dailyTrack);
  refresh(0);
} catch (error) {
  console.error(error);
  showSceneProblem('O ambiente 3D precisa de WebGL 2. Use os controles abaixo para explorar as leituras solares.');
}
