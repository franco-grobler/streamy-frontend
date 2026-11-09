import { describe, expect, it } from 'vitest';

import { channel, inboxEntry, video } from '@/api/testing/fixtures';
import { followDefaultLabel, notificationKind, notificationTarget } from '@/lib/notifications';
import { watchLocation } from '@/router/locations';
import { RouteName } from '@/router/routes';

const CHANNEL_ID = channel().id;
const VIDEO_ID = video().id;

describe(notificationKind, () => {
	it('says what each kind of notification is about', () => {
		expect(notificationKind('comment-reply')).toBe('New reply to your comment');
	});

	it('calls a kind it has no words for a notification', () => {
		expect(notificationKind('live-started')).toBe('Notification');
	});
});

describe(notificationTarget, () => {
	it('leads to the video a notification is about', () => {
		expect(notificationTarget(inboxEntry(1))).toStrictEqual(watchLocation(VIDEO_ID));
	});

	it('leads to the channel when it is about no video', () => {
		const { videoId: _video, ...aboutChannel } = inboxEntry(1);
		expect(notificationTarget(aboutChannel)).toStrictEqual({
			name: RouteName.ChannelById,
			params: { id: CHANNEL_ID },
		});
	});

	it('leads nowhere when it is about neither', () => {
		const { videoId: _video, channelId: _channel, ...aboutNothing } = inboxEntry(1);
		expect(notificationTarget(aboutNothing)).toBeUndefined();
	});
});

describe(followDefaultLabel, () => {
	it('names the level the default is', () => {
		expect(followDefaultLabel('personalised')).toBe('Your default (Highlights)');
	});

	it('says only "Your default" while that is unknown', () => {
		expect(followDefaultLabel()).toBe('Your default');
	});
});
