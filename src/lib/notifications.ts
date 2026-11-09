import type { RouteLocationRaw } from 'vue-router';

import type { InboxEntry, NotificationPreferences } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { watchLocation } from '@/router/locations';
import { RouteName } from '@/router/routes';

/** The heading for a kind this app has no words for yet: the notification's own title and body say the rest. */
const OTHER_KIND = 'Notification';

/** What each kind of notification is about, in a few words: its heading when it has no title of its own. */
const KINDS: Readonly<Partial<Record<string, string>>> = {
	'video-published': 'New video',
	'comment-reply': 'New reply to your comment',
	'comment-on-video': 'New comment on your video',
	'comment-flagged': 'A comment was flagged for review',
	'transcode-failed': 'A video could not be processed',
	'new-subscriber': 'New subscriber',
};

/** The words for `kind`: the API's set of kinds is open, so one this app doesn't know yet reads as a notification. */
export const notificationKind = (kind: InboxEntry['kind']): string => KINDS[kind] ?? OTHER_KIND;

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

/** A channel's bell level: one of its own, or "default" while it follows the viewer's default level. */
export type ChannelLevel = BellLevel | 'default';

/** How the choice to follow the default reads: with the level the default is, once that is known. */
export const followDefaultLabel = (defaultLevel?: BellLevel): string => {
	const named = BELL_LEVELS.find((level) => level.value === defaultLevel);
	return named === undefined ? 'Your default' : `Your default (${named.label})`;
};
