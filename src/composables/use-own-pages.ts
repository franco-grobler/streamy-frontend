import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { useApi } from '@/api/plugin';
import { type Page, type PageQuery, type Pages, usePages } from '@/composables/use-pages';
import { useSession } from '@/session/plugin';

/** Loads a page of one of the viewer's own lists through `api`, which then carries their token. */
type LoadOwnPage<TItem> = (api: StreamyApi, query: PageQuery) => Promise<Page<TItem>>;

/**
 * One of the signed-in viewer's own lists, a page at a time, as usePages loads it. Each page is asked for once a kept
 * session is restored, so the request carries the viewer's token.
 */
export const useOwnPages = <TItem>(load: LoadOwnPage<TItem>, dependsOn: () => unknown): Pages<TItem> => {
	const api = useApi();
	const session = useSession();
	return usePages(async (query) => {
		await session.ready;
		return load(api, query);
	}, dependsOn);
};

/** One of the channels the viewer subscribes to: its id, and when they subscribed. */
type Subscription = Awaited<ReturnType<StreamyApi['engagement']['listSubscriptions']>>['items'][number];

/** The channels the signed-in viewer subscribes to, a page at a time: on the subscriptions page, and their bells. */
export const useOwnSubscriptions = (): Pages<Subscription> =>
	useOwnPages(
		async (api, query) => api.engagement.listSubscriptions(query),
		() => 'subscriptions',
	);
