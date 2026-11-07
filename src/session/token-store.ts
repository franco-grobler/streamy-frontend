const STORAGE_KEY = 'streamy.refresh-token';

/** The part of Web Storage a token store uses. */
type Shelf = Pick<Storage, 'getItem' | 'removeItem' | 'setItem'>;

/**
 * Where the refresh token is kept between page loads. The access token never is: it lives in memory, and a reload
 * exchanges the refresh token for a new pair. The API sends both in a JSON body and has no cookie to keep them out of
 * reach of scripts, so the refresh token has to be stored somewhere scripts can read; by default only for the tab.
 */
export interface TokenStore {
	/** The refresh token kept from an earlier page load, if any. */
	readonly read: () => string | undefined;
	/** Keeps a new refresh token: in this browser when `remember`, else only for this tab. */
	readonly keep: (token: string, remember: boolean) => void;
	/** Replaces the kept refresh token, where it is kept, after an exchange. */
	readonly replace: (token: string) => void;
	/** Forgets the refresh token, wherever it is kept. */
	readonly clear: () => void;
}

// Storage can be refused (some private windows): the session then lasts the page load.
const readFrom = (shelf: Shelf): string | undefined => {
	try {
		return shelf.getItem(STORAGE_KEY) ?? undefined;
	} catch {
		return undefined;
	}
};

const putOn = (shelf: Shelf, token: string): void => {
	try {
		shelf.setItem(STORAGE_KEY, token);
	} catch {
		// Refused: kept in memory only, by the session.
	}
};

const takeFrom = (shelf: Shelf): void => {
	try {
		shelf.removeItem(STORAGE_KEY);
	} catch {
		// Refused: there is nothing stored to take.
	}
};

/** A token store on the browser's storage: local storage for a remembered session, session storage for a tab's. */
export const browserTokenStore = (remembered: Shelf = localStorage, forTab: Shelf = sessionStorage): TokenStore => {
	const clear = (): void => {
		takeFrom(remembered);
		takeFrom(forTab);
	};
	return {
		read: () => readFrom(remembered) ?? readFrom(forTab),
		keep: (token, remember) => {
			clear();
			putOn(remember ? remembered : forTab, token);
		},
		replace: (token) => {
			putOn(readFrom(remembered) === undefined ? forTab : remembered, token);
		},
		clear,
	};
};
