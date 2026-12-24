import { version } from '../package.json';

/** Where this copy of the app is hosted and which version it is, for printed pages. */
export interface AppInfo {
  readonly url: string;
  readonly version: string;
}

/** Reads the address from the page itself, so it stays right if the app moves to another host. */
export function appInfo(pageUrl: string): AppInfo {
  return { url: new URL('.', pageUrl).href, version };
}
