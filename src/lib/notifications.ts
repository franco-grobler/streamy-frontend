import type { RouteLocationRaw } from 'vue-router';

import type { InboxEntry, NotificationPreferences } from '@/api/types';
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

/** How much a subscriber hears from a channel: by default, or for one channel. */
export type BellLevel = NotificationPreferences['defaultLevel'];

/** The bell levels, as the viewer reads them. */
export const BELL_LEVELS: readonly { readonly value: BellLevel; readonly label: string; readonly hint: string }[] = [
	{ value: 'all', label: 'Every new video', hint: 'Each time the channel publishes.' },
	{ value: 'personalised', label: 'Highlights', hint: 'Only the videos you are most likely to watch.' },
	{ value: 'none', label: 'None', hint: 'Nothing from the channel.' },
];
