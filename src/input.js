// The hand. A finger or a captured mouse moves the hammer by how far it travels, never by where it is.
export class Hand {
  constructor(el, { onPause, playing }) {
    this.dx = this.dy = 0; this.id = null; this.touch = matchMedia('(pointer: coarse)').matches;
    this.locked = false; this.x = this.y = 0; this.playing = playing;
    el.addEventListener('pointerdown', (e) => {
      if (!playing()) return;
      if (e.pointerType === 'mouse') { if (!this.locked) this.capture(el); return; }
      e.preventDefault();
      if (this.id !== null) return; // one finger is enough
      this.touch = true; this.id = e.pointerId; this.x = e.clientX; this.y = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener('pointermove', (e) => {
      if (!playing()) return;
      if (e.pointerType === 'mouse') {
        this.touch = false;
        if (this.locked) { this.add(e.movementX, e.movementY); return; }
        if (this.mx !== undefined) this.add(e.clientX - this.mx, e.clientY - this.my); // where the mouse cannot be captured
        this.mx = e.clientX; this.my = e.clientY;
        return;
      }
      if (e.pointerId !== this.id) return;
      this.add(e.clientX - this.x, e.clientY - this.y);
      this.x = e.clientX; this.y = e.clientY;
    });
    const up = (e) => { if (e.pointerId === this.id) this.id = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('pointerleave', () => { this.mx = undefined; });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked; this.locked = document.pointerLockElement === el; this.mx = undefined;
      if (was && !this.locked && playing()) onPause();
    });
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) el.addEventListener(n, (e) => e.preventDefault(), { passive: false });
  }
  capture(el) { try { const p = el.requestPointerLock?.(); p?.catch?.(() => {}); } catch {} }
  release() { this.id = null; if (document.pointerLockElement) document.exitPointerLock(); }
  add(x, y) { this.dx += x; this.dy += y; }
  take() { const r = [this.dx, this.dy]; this.dx = this.dy = 0; return r; }
}
