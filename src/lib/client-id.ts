const STORAGE_KEY = 'streamy.client-id';
const ID_BYTES = 16;
const HEX = 16;
const BYTE_DIGITS = 2;

/**
 * 128 random bits as hex. Not crypto.randomUUID, which browsers only provide over HTTPS: the dev server is also reached
 * over plain HTTP.
 */
const randomId = (): string =>
	Array.from(crypto.getRandomValues(new Uint8Array(ID_BYTES)), (byte) =>
		byte.toString(HEX).padStart(BYTE_DIGITS, '0'),
	).join('');

/** The id for this page load, used when local storage is refused. */
const PAGE_LOAD_ID = randomId();

/**
 * This browser's anonymous identity in playback sessions. The backend keys a signed-out viewer's sessions on it, to
 * collapse repeat views and to recommend to them. It is random, says nothing about the viewer, and is kept in local
 * storage until they clear the site's data; where storage is refused (some private windows), it lasts the page load.
 */
export const clientId = (): string => {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored !== null) {
			return stored;
		}
		const created = randomId();
		localStorage.setItem(STORAGE_KEY, created);
		return created;
	} catch {
		return PAGE_LOAD_ID;
	}
};
