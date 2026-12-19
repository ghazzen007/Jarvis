// Input -> buffered actions. The controller asks "was attack pressed in the last 0.15 s?"
// so a press slightly before an attack ends still chains (input buffering).

export type Action = 'jump' | 'attack' | 'special' | 'dash';

export class Input {
  left = false;
  right = false;
  jumpHeld = false;
  time = 0;
  private pressedAt: Record<Action, number> = { jump: -9, attack: -9, special: -9, dash: -9 };
  onPause: () => void = () => {};
  onAnyInput: () => void = () => {};

  get dir() { return (this.right ? 1 : 0) - (this.left ? 1 : 0); }

  press(a: Action) {
    this.pressedAt[a] = this.time;
    if (a === 'jump') this.jumpHeld = true;
  }
  release(a: Action) { if (a === 'jump') this.jumpHeld = false; }

  /** True (and clears it) if the action was pressed within the buffer window. */
  consume(a: Action, window: number) {
    if (this.time - this.pressedAt[a] <= window) { this.pressedAt[a] = -9; return true; }
    return false;
  }
  peek(a: Action, window: number) { return this.time - this.pressedAt[a] <= window; }
  clear() { for (const k in this.pressedAt) this.pressedAt[k as Action] = -9; this.left = this.right = this.jumpHeld = false; }

  bindKeyboard() {
    const map: Record<string, Action | 'left' | 'right'> = {
      arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
      arrowup: 'jump', w: 'jump', k: 'jump', ' ': 'jump', z: 'jump',
      j: 'attack', x: 'attack', l: 'special', c: 'special', shift: 'dash', ';': 'dash', v: 'dash',
    };
    addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (k === 'p' || k === 'escape') { this.onPause(); e.preventDefault(); return; }
      const m = map[k]; if (!m) return;
      e.preventDefault(); this.onAnyInput();
      if (e.repeat) return;
      if (m === 'left') this.left = true; else if (m === 'right') this.right = true; else this.press(m);
    });
    addEventListener('keyup', e => {
      const m = map[e.key.toLowerCase()]; if (!m) return;
      if (m === 'left') this.left = false; else if (m === 'right') this.right = false; else this.release(m);
    });
    addEventListener('blur', () => this.clear());
  }

  /** Multi-touch safe on-screen button (pointer capture, cancel-safe). */
  bindButton(el: HTMLElement, down: () => void, up?: () => void) {
    let id: number | null = null;
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); this.onAnyInput();
      id = e.pointerId; try { el.setPointerCapture(id); } catch { /* ignore */ }
      el.classList.add('down'); down();
      if (navigator.vibrate) try { navigator.vibrate(8); } catch { /* ignore */ }
    });
    const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = null; el.classList.remove('down'); up?.(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  }

  bindTouch(ids: { left: string; right: string; attack: string; jump: string; special: string; dash: string }) {
    const $ = (i: string) => document.getElementById(i)!;
    this.bindButton($(ids.left), () => (this.left = true), () => (this.left = false));
    this.bindButton($(ids.right), () => (this.right = true), () => (this.right = false));
    this.bindButton($(ids.attack), () => this.press('attack'));
    this.bindButton($(ids.jump), () => this.press('jump'), () => this.release('jump'));
    this.bindButton($(ids.special), () => this.press('special'));
    this.bindButton($(ids.dash), () => this.press('dash'));
  }
}
