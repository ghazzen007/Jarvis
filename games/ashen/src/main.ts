import * as THREE from 'three';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './style.css';
import heroUrl from './assets/ashen.png';
import bossUrl from './assets/scarface.png';
import { SIM_DT } from './config';
import { Input } from './core/input';
import { unlockAudio, setMusic, tickMusic, setMuted, isMuted, suspendAudio } from './core/audio';
import { Stage } from './render/stage';
import { World } from './game/world';
import { DomHud } from './ui/hud';

const $ = (id: string) => document.getElementById(id)!;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch', isTouch);

function loadTex(url: string) {
  return new Promise<THREE.Texture>((res, rej) => new THREE.TextureLoader().load(url, t => {
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace; res(t);
  }, undefined, rej));
}

async function boot() {
  const [heroTex, bossTex] = await Promise.all([loadTex(heroUrl), loadTex(bossUrl), document.fonts?.load('700 12px "Pixelify Sans"').catch(() => {}), document.fonts?.load('700 12px "Silkscreen"').catch(() => {})]);
  const canvas = $('game') as HTMLCanvasElement;
  const stage = new Stage(canvas);
  const input = new Input();
  const hud = new DomHud(heroTex.image as HTMLImageElement);
  const world = new World(stage, input, heroTex, bossTex, hud);
  input.bindKeyboard();
  input.bindTouch({ left: 'btn-left', right: 'btn-right', attack: 'btn-attack', jump: 'btn-jump', special: 'btn-special', dash: 'btn-dash' });

  let paused = false;
  const setPaused = (p: boolean) => {
    if (world.mode !== 'play') p = false;
    paused = p; $('pause').classList.toggle('show', p); suspendAudio(p); input.clear();
  };
  const start = () => {
    unlockAudio();
    if (isTouch) {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
      try { (el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.())?.catch?.(() => {}); } catch { /* not allowed */ }
      try { (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {}); } catch { /* not supported */ }
    }
    hud.hideEnd(); $('title').classList.remove('show'); setPaused(false);
    world.reset(); world.mode = 'play'; document.body.classList.add('playing');
    setMusic(true, false);
  };
  hud.onRestart = start;
  $('btn-start').addEventListener('click', start);
  $('btn-resume').addEventListener('click', () => setPaused(false));
  $('btn-quit').addEventListener('click', start);
  $('btn-pause').addEventListener('pointerdown', e => { e.preventDefault(); setPaused(!paused); });
  $('btn-mute').addEventListener('click', () => { setMuted(!isMuted()); $('btn-mute').textContent = `SOUND: ${isMuted() ? 'OFF' : 'ON'}`; });
  input.onPause = () => { if (world.mode === 'title') start(); else setPaused(!paused); };
  addEventListener('keydown', e => { if (world.mode === 'title' && (e.key === 'Enter' || e.key === ' ')) start(); else if (world.mode === 'over' && e.key === 'Enter') start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

  const fit = () => { const { cssW, cssH } = stage.resize(); canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px'; world.resize(); };
  addEventListener('resize', fit); fit();

  $('title').classList.add('ready');

  // fixed 60 Hz simulation, rendered with interpolation so motion is smooth on 90/120 Hz screens too
  let last = performance.now(), acc = 0, hard = false;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) {
      acc += dt;
      let n = 0;
      while (acc >= SIM_DT && n < 6) { world.step(SIM_DT); acc -= SIM_DT; n++; }
      if (n === 6) acc = 0;
      hud.update(world, dt);
      if (world.mode === 'play' && world.boss.phase === 2 && !hard) { hard = true; setMusic(true, true); }
      if (world.mode === 'play' && world.boss.phase === 1) hard = false;
    }
    tickMusic();
    world.render(paused ? 1 : acc / SIM_DT);
  };
  requestAnimationFrame(frame);
  (window as unknown as { __world: World }).__world = world;
}

boot().catch(err => { $('loading').textContent = 'failed to load: ' + String(err); console.error(err); });
