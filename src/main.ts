import './presentation/styles.css';
import { ProgressService } from '#application/progress.ts';
import { SettingsService } from '#application/settings.ts';
import { StickInput } from '#application/stick-input.ts';
import { ENGLISH } from '#content/en.ts';
import { FREE_DIG_AFTER, STAGES } from '#content/stages.ts';
import { BrowserStore } from '#infrastructure/browser-store.ts';
import { GamepadSticks } from '#infrastructure/gamepad-sticks.ts';
import { KeyboardSticks } from '#infrastructure/keyboard-sticks.ts';
import { WebSound } from '#infrastructure/web-sound.ts';
import { App } from '#presentation/app.ts';
import { TouchSticks } from '#presentation/ui/touch-sticks.ts';

/* The only place where the layers are joined together. */

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('The page has no #app element');

const store = new BrowserStore(() => window.localStorage);
const touch = new TouchSticks();

new App(root, {
  text: ENGLISH,
  stages: STAGES,
  settings: new SettingsService(store),
  progress: new ProgressService(store, {
    stages: STAGES.map(({ id }) => id),
    freeDigAfter: FREE_DIG_AFTER,
  }),
  input: new StickInput([new GamepadSticks(navigator), new KeyboardSticks(window), touch]),
  touch,
  sound: new WebSound(),
  random: Math.random,
}).start();

// Lets the hosted web version open without a connection. The other versions are already on the device.
if (import.meta.env.PROD && import.meta.env.MODE === 'web' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // The game still works online.
  });
}
