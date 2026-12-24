import { PAPER_SIZES_MM, type PaperSize } from '../core';
import type { KeyValueStorage } from './userDataStore';

/** A device setting, like the printer it belongs to, so it isn't synced or kept per player. */
export const PAPER_SIZE_KEY = 'tangram-studio.paper-size.v1';
export const PAPER_INK_KEY = 'tangram-studio.paper-ink.v1';

/** Letter is standard in the US, Canada, Mexico and a few other countries; A4 almost everywhere else. */
const LETTER_REGION = /[-_](US|CA|MX|PH|CL|CO|VE|CR|GT|SV|NI|PA|DO|PR)\b/i;

export function loadPaperSize(storage: KeyValueStorage | null, language: string): PaperSize {
  try {
    const saved = storage?.getItem(PAPER_SIZE_KEY);
    if (saved && Object.hasOwn(PAPER_SIZES_MM, saved)) return saved as PaperSize;
  } catch {
    // Fall back to the region's usual size.
  }
  return LETTER_REGION.test(language) ? 'letter' : 'a4';
}

export function savePaperSize(storage: KeyValueStorage | null, paper: PaperSize): void {
  try {
    storage?.setItem(PAPER_SIZE_KEY, paper);
  } catch {
    // The choice still applies until the dialog closes.
  }
}

/** Whether to print in color. Black ink only is an opt-in. */
export function loadPaperColor(storage: KeyValueStorage | null): boolean {
  try {
    return storage?.getItem(PAPER_INK_KEY) !== 'black';
  } catch {
    return true;
  }
}

export function savePaperColor(storage: KeyValueStorage | null, color: boolean): void {
  try {
    storage?.setItem(PAPER_INK_KEY, color ? 'color' : 'black');
  } catch {
    // The choice still applies until the dialog closes.
  }
}
