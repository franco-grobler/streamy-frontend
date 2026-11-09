import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem, watchedVideo } from '@/api/testing/fixtures';
import { HTTP_NO_CONTENT } from '@/api/testing/http';
import type { HistoryItem } from '@/api/types';
import HistoryEntry from '@/components/HistoryEntry.vue';
import { pressButton } from '@/components/testing';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { mountWithApiAndRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T09:00:00Z');
const { videoId: VIDEO_ID, channelId: CHANNEL_ID } = feedItem();

/** The entry for the fixture video, watched two days before NOW, with `fields`: its video, or `unavailable`. */
const entry = (fields: DeepReadonly<Partial<HistoryItem>> = {}): DeepReadonly<HistoryItem> => ({
	videoId: VIDEO_ID,
	watchedAt: '2026-10-28T09:00:00Z',
	...fields,
});

/** The entry for a video the history describes as `video`. */
const describedAs = (video: DeepReadonly<NonNullable<HistoryItem['video']>>): DeepReadonly<HistoryItem> =>
	entry({ unavailable: false, video });

/** HistoryEntry showing `shown`, with the API answering from `routes`. */
const mountEntry = async (
	shown: DeepReadonly<HistoryItem>,
	routes: Parameters<typeof mountWithApiAndRouter>[0] = {},
): ReturnType<typeof mountWithApiAndRouter> =>
	mountWithApiAndRouter(routes, () => mount(HistoryEntry, { props: { entry: shown, now: NOW } }));

describe('a history entry whose video the history describes', () => {
	it('shows the video from the history alone, opening it, and its channel, opening that', async () => {
		const { wrapper, sent } = await mountEntry(describedAs(watchedVideo()));

		expect(wrapper.get('h3 a').attributes('href')).toBe(`/watch/${VIDEO_ID}`);
		expect(wrapper.get('.channel-link').attributes('href')).toBe(`/channel/${String(CHANNEL_ID)}`);
		expect(wrapper.get('.video-thumbnail .image').attributes('src')).toBe(watchedVideo().thumbnailUrl);
		expect(wrapper.get('.duration').text()).toBe('12:34');
		expect(sent()).toStrictEqual([]);
	});

	it("names no channel when the history couldn't reach the channel's details", async () => {
		const { channelTitle: _title, channelHandle: _handle, channelAvatarUrl: _avatar, ...unnamed } = watchedVideo();
		const { wrapper } = await mountEntry(describedAs(unnamed));

		expect(wrapper.get('h3').text()).toBe('Night swim in the Atlantic');
		expect(wrapper.find('.channel-link').exists()).toBe(false);
		expect(wrapper.text()).not.toContain('Cold Water Club');
	});
});

describe('a history entry whose video the history does not describe', () => {
	it('says a video that can no longer be watched is unavailable, and still removes it', async () => {
		const { wrapper, sent } = await mountEntry(entry({ unavailable: true }), {
			[`/users/me/history/${VIDEO_ID}`]: [[HTTP_NO_CONTENT]],
		});
		expect(wrapper.get('p').text()).toBe('This video is unavailable.');
		expect(wrapper.find('.video-row').exists()).toBe(false);

		await pressButton(wrapper, 'Remove');
		expect(wrapper.get('[role="status"]').text()).toBe('Removed from your history.');
		expect(sent()).toStrictEqual([`DELETE /users/me/history/${VIDEO_ID}`]);
	});

	it('shows one it could not describe just then as stored, still opening the video, and asks for nothing', async () => {
		const { wrapper, sent } = await mountEntry(entry());

		expect(wrapper.get('p').text()).toBe(
			"This video's details could not be loaded, and it may no longer be available. Watch it",
		);
		expect(wrapper.get('p a').attributes('href')).toBe(`/watch/${VIDEO_ID}`);
		expect(wrapper.get('.when time').text()).toBe('Watched 2 days ago');
		expect(sent()).toStrictEqual([]);
	});
});
