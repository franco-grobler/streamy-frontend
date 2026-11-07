import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import type { Playlist } from '@/api/types';
import { mapPage, type Page, type PageQuery } from '@/composables/use-pages';
import { videoCards, type VideoCardItem } from '@/lib/video-cards';

/*
 * A page of channel `id`'s published videos, as cards show them. A video's own record carries no counters, so these
 * cards show no views: asking for each video's would cost a request per card.
 */
export const channelVideos = async (api: StreamyApi, id: string, query: PageQuery): Promise<Page<VideoCardItem>> =>
	mapPage(await api.video.listVideos({ ...query, channelId: id, status: 'published' }), videoCards);

/** A page of channel `id`'s public playlists. */
export const channelPlaylists = async (api: StreamyApi, id: string, query: PageQuery): Promise<Page<Playlist>> =>
	api.playlists.listPlaylists({ ...query, channelId: id });
