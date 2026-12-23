/// <reference types="vite-plugin-pwa/client" />
import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

const CHECK_EVERY = 60 * 60 * 1000;
const listeners = new Set<() => void>();
let ready = false;

const activate = registerSW({
  onNeedRefresh() {
    ready = true;
    listeners.forEach(listener => listener());
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    let checked = Date.now();
    // Phones keep the app alive for days, so also look when it returns to the foreground.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < CHECK_EVERY) return;
      checked = Date.now();
      registration.update().catch(() => {});
    });
  },
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** True once a new version has been downloaded and is waiting to take over. */
export const useUpdateReady = () => useSyncExternalStore(subscribe, () => ready);

/** Switches to the new version and reloads. Progress is saved as the page closes. */
export const applyUpdate = () => activate(true);
