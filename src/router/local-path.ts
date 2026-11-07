/**
 * `value` when it is a path within this app, such as `/watch/…`, else undefined. Where to go after signing in arrives
 * in the address, so anything that would leave the app (`//elsewhere.example`, `https://…`) is never followed.
 */
export const localPath = (value: unknown): string | undefined =>
	typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
		? value
		: undefined;
