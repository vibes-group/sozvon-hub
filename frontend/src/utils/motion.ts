import { KEYS } from './storage';

// Decorative animations follow the OS "reduce motion" setting at load (see
// index.html) until the user flips the switch in «Оформление». CSS keys off
// `data-motion="off"` on <html>.

export function applyMotion(on: boolean): void {
  localStorage.setItem(KEYS.motion, on ? 'on' : 'off');
  if (on) delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion = 'off';
}

export function motionOn(): boolean {
  return document.documentElement.dataset.motion !== 'off';
}
