import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { useApi } from '@/api/plugin';
import { type AsyncResource, useAsync } from '@/composables/use-async';
import { useSession } from '@/session/plugin';

/**
 * As useAsync, for what is asked about the signed-in viewer: once a kept session is restored, `load` asks it of `api`,
 * which then carries their token. Signed out, it is undefined, and nothing is asked. It is asked again as the viewer
 * signs in or out, and as what `reloadOn` reads changes.
 */
export const useViewerAsync = <TData>(
	load: (api: StreamyApi) => Promise<TData>,
	reloadOn?: () => unknown,
): AsyncResource<TData | undefined> => {
	const api = useApi();
	const session = useSession();
	return useAsync(
		async () => {
			await session.ready;
			return session.signedIn.value ? load(api) : undefined;
		},
		() => [session.signedIn.value, reloadOn?.()],
	);
};
