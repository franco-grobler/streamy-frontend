/**
 * Calls `stop` if `signal` aborts while `pending` has not settled, and stops listening once it has (which the promise
 * returned says): one upload's signal is shared by every part sent and every wait before a retry, which must not each
 * leave a listener behind.
 */
export const onAbortWhile = async (
	signal: Readonly<AbortSignal>,
	pending: Promise<unknown>,
	stop: () => void,
): Promise<void> => {
	const settled = new AbortController();
	signal.addEventListener('abort', stop, { once: true, signal: settled.signal });
	await Promise.allSettled([pending]);
	settled.abort();
};
