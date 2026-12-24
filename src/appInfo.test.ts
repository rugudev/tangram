import { expect, it } from 'vitest';
import { appInfo } from './appInfo';

it('takes the address from wherever the app is hosted, without private parts of the link', () => {
  expect(appInfo('https://rugudev.github.io/tangram/').url).toBe('https://rugudev.github.io/tangram/');
  expect(appInfo('https://example.com/index.html?x=1#pair=secret').url).toBe('https://example.com/');
  expect(appInfo('https://example.com/').version).toMatch(/^\d+\.\d+\.\d+$/);
});
