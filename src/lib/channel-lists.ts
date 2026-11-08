import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import type { Playlist, Video } from '@/api/types';
import { mapPage, type Page, type PageQuery } from '@/composables/use-pages';
import { videoCards, type VideoCardItem } from '@/lib/video-cards';

/** A loader of channel `id`'s pages, from one of the API's lists that a channel can narrow. */
const byChannel =
	<TItem>(list: (api: StreamyApi, query: PageQuery & { readonly channelId: string }) => Promise<Page<TItem>>) =>
	async (api: StreamyApi, id: string, query: PageQuery): Promise<Page<TItem>> =>
		list(api, { ...query, channelId: id });

/*
 * A page of a channel's published videos, as cards show them. A video's own record carries no counters, so these cards
 * show no views: asking for each video's would cost a request per card.
 */
export const channelVideos = byChannel<VideoCardItem>(async (api, query) =>
	mapPage(await api.video.listVideos({ ...query, status: 'published' }), videoCards),
);

/** A page of a channel's public playlists. */
export const channelPlaylists = byChannel<Playlist>(async (api, query) => api.playlists.listPlaylists(query));

/** A page of every one of a channel's videos, whatever state it is in: only its owner is given them all. */
export const everyVideo = byChannel<Video>(async (api, query) => api.video.listVideos(query));
