import type { RouteLocationRaw } from 'vue-router';

import type { InboxEntry } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { watchLocation } from '@/router/locations';
import { RouteName } from '@/router/routes';

/** What each kind of notification is about, in a few words: its heading when it has no title of its own. */
const KINDS: Readonly<Record<InboxEntry['kind'], string>> = {
	'video-published': 'New video',
	'comment-reply': 'New reply to your comment',
	'comment-on-video': 'New comment on your video',
	'comment-flagged': 'A comment was flagged for review',
	'transcode-failed': 'A video could not be processed',
	'new-subscriber': 'New subscriber',
	// A kind this app has no words for yet: the notification's own title and body say the rest.
	other: 'Notification',
};

export const notificationKind = (kind: InboxEntry['kind']): string => KINDS[kind];

/** Where a notification leads: to the video it is about, else to the channel, else nowhere. */
export const notificationTarget = (entry: DeepReadonly<InboxEntry>): RouteLocationRaw | undefined => {
	if (entry.videoId !== undefined) {
		return watchLocation(entry.videoId);
	}
	return entry.channelId === undefined ? undefined : { name: RouteName.ChannelById, params: { id: entry.channelId } };
};
