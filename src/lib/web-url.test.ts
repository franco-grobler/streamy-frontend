import { describe, expect, it } from 'vitest';

import { webUrl } from '@/lib/web-url';

/** A script address, the kind of link webUrl must refuse: put together, as it is data under test, not code to run. */
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');

describe(webUrl, () => {
	it.each([
		['https://coldwater.club/route', 'https://coldwater.club/route'],
		['http://coldwater.club', 'http://coldwater.club'],
	])('keeps the web address %s', (url, kept) => {
		expect(webUrl(url)).toBe(kept);
	});

	it.each([
		['a script', SCRIPT_URL],
		['inline data', 'data:text/plain,hello'],
		['another scheme', 'mailto:hello@coldwater.club'],
		['something that is not a URL', 'coldwater club'],
	])('refuses %s', (_case, url) => {
		expect(webUrl(url)).toBeUndefined();
	});
});
