import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { comment, video } from '@/api/testing/fixtures';
import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import { stubApi } from '@/api/testing/stub-api';
import type { Answer } from '@/api/testing/stub-fetch';
import VideoComments from '@/components/VideoComments.vue';

const VIDEO_ID = video().id;
const COMMENTS_PATH = `/videos/${VIDEO_ID}/comments`;

/** A page with one comment, `text`, followed by another page when `nextCursor` is given. */
const page = (text: string, nextCursor?: string): Answer => [
	HTTP_OK,
	{ items: [comment(`3c0aa0e1-7d2b-4c19-9e8f-${String(text.length).padStart(12, '0')}`, text)], nextCursor },
];

interface Mounted {
	readonly wrapper: VueWrapper;
	/** The cursor each request for comments asked from, or `first` for the first page. */
	readonly cursors: () => readonly string[];
}

/** The comments of the fixture video, answered with `answers` in turn, once the first has settled. */
const mountComments = async (...answers: readonly Answer[]): Promise<Mounted> => {
	const { wrapper, sentRequests } = await mountWithApi({ [COMMENTS_PATH]: answers }, () =>
		mount(VideoComments, { props: { videoId: VIDEO_ID } }),
	);
	return {
		wrapper,
		cursors: () => sentRequests().map((request) => new URL(request.url).searchParams.get('cursor') ?? 'first'),
	};
};

/** Presses the section's button, and lets the request it makes settle. */
const press = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('button.more').trigger('click');
	await flushPromises();
};

const textsOf = (wrapper: VueWrapper): readonly string[] => wrapper.findAll('.text').map((text) => text.text());

describe('video comments', () => {
	it('says it is loading until the first comments arrive', () => {
		const { plugin } = stubApi({ [COMMENTS_PATH]: [page('First')] });
		const wrapper = mount(VideoComments, { props: { videoId: VIDEO_ID }, global: { plugins: [plugin] } });
		expect(wrapper.get('[role="status"]').text()).toBe('Loading comments…');
	});

	it('lists the first page of comments, under a heading', async () => {
		const { wrapper } = await mountComments(page('First'));

		expect(wrapper.get('h2').text()).toBe('Comments');
		expect(textsOf(wrapper)).toStrictEqual(['First']);
		expect(wrapper.find('button.more').exists()).toBe(false);
	});

	it('says so when there are no comments', async () => {
		const { wrapper } = await mountComments([HTTP_OK, { items: [] }]);
		expect(wrapper.get('h2 + p').text()).toBe('No comments yet.');
	});

	it('shows more on "Show more comments", from where the last page ended', async () => {
		const { wrapper, cursors } = await mountComments(page('First', 'after-first'), page('Second'));
		await press(wrapper);

		expect(cursors()).toStrictEqual(['first', 'after-first']);
		expect(textsOf(wrapper)).toStrictEqual(['First', 'Second']);
		expect(wrapper.find('button.more').exists()).toBe(false);
	});

	it('keeps its button while more load, says so, and asks only once', async () => {
		const { wrapper, cursors } = await mountComments(page('First', 'after-first'), page('Second'));
		const button = wrapper.get('button.more');
		await button.trigger('click');
		await button.trigger('click');

		expect(button.text()).toBe('Loading comments…');
		expect(button.attributes('aria-disabled')).toBe('true');
		await flushPromises();
		expect(cursors()).toStrictEqual(['first', 'after-first']);
	});
});

describe('video comments, when a page fails', () => {
	it('says the comments could not be loaded, and tries again', async () => {
		const { wrapper } = await mountComments(UNAVAILABLE, page('First'));
		expect(wrapper.get('[role="alert"]').text()).toBe(
			'The comments could not be loaded. Check your connection and try again.',
		);

		await press(wrapper);
		expect(textsOf(wrapper)).toStrictEqual(['First']);
	});

	it('keeps the comments shown when more could not be loaded, and asks for the same page again', async () => {
		const { wrapper, cursors } = await mountComments(page('First', 'after-first'), UNAVAILABLE, page('Second'));
		await press(wrapper);
		expect(wrapper.get('[role="alert"]').text()).toContain('More comments could not be loaded.');
		expect(textsOf(wrapper)).toStrictEqual(['First']);

		await press(wrapper);
		expect(cursors()).toStrictEqual(['first', 'after-first', 'after-first']);
	});
});

describe('video comments, and keyboard focus', () => {
	it('moves focus to the first new comment, as the button goes with the last page', async () => {
		const { wrapper } = await mountWithApi({ [COMMENTS_PATH]: [page('First', 'after-first'), page('Second')] }, () =>
			mount(VideoComments, { props: { videoId: VIDEO_ID }, attachTo: document.body }),
		);
		await press(wrapper);

		expect(wrapper.find('button.more').exists()).toBe(false);
		expect(document.activeElement).toBe(wrapper.findAll('li')[1]?.element);
	});

	it('leaves focus on the button when more could not be loaded', async () => {
		const { wrapper } = await mountWithApi({ [COMMENTS_PATH]: [page('First', 'after-first'), UNAVAILABLE] }, () =>
			mount(VideoComments, { props: { videoId: VIDEO_ID }, attachTo: document.body }),
		);
		const button = wrapper.get<HTMLButtonElement>('button.more');
		button.element.focus();
		await press(wrapper);

		expect(document.activeElement).toBe(button.element);
	});

	it('does nothing more when the comments are gone before the page arrives', async () => {
		const { wrapper } = await mountComments(page('First', 'after-first'), page('Second'));
		const pressing = wrapper.get('button.more').trigger('click');
		wrapper.unmount();
		await pressing;
		await flushPromises();

		expect(document.activeElement).toBe(document.body);
	});
});
