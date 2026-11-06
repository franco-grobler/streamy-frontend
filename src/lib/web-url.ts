const WEB_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * `url` when it is a web address, to link to; `undefined` for anything else. A channel's links are whatever its owner
 * typed, and a `javascript:` or `data:` link would run in the viewer's page when followed.
 */
export const webUrl = (url: string): string | undefined => {
	try {
		return WEB_PROTOCOLS.has(new URL(url).protocol) ? url : undefined;
	} catch {
		// Not a URL at all.
		return undefined;
	}
};
