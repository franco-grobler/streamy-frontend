/** The app's configuration, read once at startup from Vite's environment. */
export interface AppConfig {
	/** Where the Streamy API is served: an absolute URL, or a path on this origin (the dev server proxies `/api`). */
	readonly apiBaseUrl: string;
}

/** The variables `readConfig` reads, as Vite exposes them on `import.meta.env`. */
export interface ConfigEnv {
	readonly VITE_API_BASE_URL?: string;
}

const isBaseUrl = (value: string): boolean => value.startsWith('/') || URL.canParse(value);

/** Reads and checks the configuration, failing at startup rather than on the first request. */
export const readConfig = (env: ConfigEnv): AppConfig => {
	const apiBaseUrl = env.VITE_API_BASE_URL;
	if (apiBaseUrl === undefined || !isBaseUrl(apiBaseUrl)) {
		throw new Error('VITE_API_BASE_URL must be set to the API base URL: an absolute URL, or a path such as /api.');
	}
	return { apiBaseUrl: apiBaseUrl.replace(/\/+$/u, '') };
};
