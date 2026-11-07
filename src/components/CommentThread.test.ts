import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { comment } from '@/api/testing/fixtures';
import { HTTP_OK } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import type { Comment } from '@/api/types';
import CommentThread from '@/components/CommentThread.vue';
import { withRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T09:30:00Z');
const PARENT = comment();
const REPLIES_PATH = `/comments/${PARENT.id}/replies`;
const SLOW_MILES = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';

/** A reply to the fixture comment by Slow Miles, answering `replyTo` when given. */
const reply = (index: number, text: string, replyTo?: string): Comment => ({
	...comment(`9e8d7c6b-5a49-4382-9716-05f4e3d2c1b${String(index)}`, text),
	parentId: PARENT.id,
	authorChannelId: SLOW_MILES,
	author: { handle: '@slowmiles', title: 'Slow Miles' },
	...(replyTo === undefined ? {} : { replyToChannelId: replyTo }),
});

const REPLIES: Answer = [
	HTTP_OK,
	{
		items: [
			reply(1, 'Same light here in March.', PARENT.authorChannelId),
			reply(2, 'Agreed with myself, apparently.', SLOW_MILES),
			reply(3, 'Who said that?', '0e0e0e0e-0e0e-4e0e-8e0e-0e0e0e0e0e0e'),
		],
	},
];

interface Mounted {
	readonly wrapper: VueWrapper;
	readonly sentRequests: () => readonly Request[];
}

/** What a test changes about the fixture comment. */
interface Variant {
	readonly replyCount?: number;
	readonly state?: Comment['state'];
}

/** The thread of the fixture comment, as `variant` changes it, whose replies the API answers with `answers` in turn. */
const mountThread = async (variant: Variant, ...answers: readonly Answer[]): Promise<Mounted> =>
	mountWithApi({ [REPLIES_PATH]: answers }, () =>
		mount(CommentThread, {
			props: { comment: { ...PARENT, ...variant }, now: NOW },
			...withRouter(),
		}),
	);

/** Shows or hides the replies, and lets any request that makes settle. */
const toggle = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('button.toggle').trigger('click');
	await flushPromises();
};

describe('comment thread', () => {
	it('offers no replies for a comment without any', async () => {
		const { wrapper } = await mountThread({ replyCount: 0 });
		expect(wrapper.find('button').exists()).toBe(false);
	});

	it('shows its replies when asked, and says how to hide them', async () => {
		const { wrapper, sentRequests } = await mountThread({}, REPLIES);
		const button = wrapper.get('button.toggle');
		expect(button.text()).toBe('Show 3 replies');
		await toggle(wrapper);

		expect(sentRequests().map((request) => new URL(request.url).pathname)).toStrictEqual([REPLIES_PATH]);
		expect(wrapper.findAll('.replies .text').map((text) => text.text())).toHaveLength(3);
		expect(button.attributes()).toMatchObject({ 'aria-expanded': 'true', 'aria-controls': `replies-${PARENT.id}` });
		expect(button.text()).toBe('Hide replies');
	});

	it('hides its replies, and shows them again without asking twice', async () => {
		const { wrapper, sentRequests } = await mountThread({}, REPLIES);
		await toggle(wrapper);
		await toggle(wrapper);
		expect(wrapper.get('.replies').attributes('style')).toBe('display: none;');

		await toggle(wrapper);
		expect(wrapper.get('.replies').attributes('style')).toBeUndefined();
		expect(sentRequests()).toHaveLength(1);
	});
});

describe('comment thread replies', () => {
	it('say who a reply answers, when they are in the thread', async () => {
		const { wrapper } = await mountThread({}, REPLIES);
		await toggle(wrapper);

		expect(wrapper.findAll('.replies li').map((item) => item.find('.reply-to').exists())).toStrictEqual([
			true,
			true,
			false,
		]);
		expect(wrapper.findAll('.reply-to').map((line) => line.text())).toStrictEqual([
			'Replying to @harbourlights',
			'Replying to @slowmiles',
		]);
	});

	it('cannot say who a reply answers when that author could not be fetched', async () => {
		const unknown = '1f1f1f1f-1f1f-4f1f-8f1f-1f1f1f1f1f1f';
		// JSON leaves the undefined author out, as the API does when the users module could not supply it.
		const authorless = { ...reply(4, 'From nowhere.'), authorChannelId: unknown, author: undefined };
		const { wrapper } = await mountThread({}, [HTTP_OK, { items: [authorless, reply(5, 'Who is this?', unknown)] }]);
		await toggle(wrapper);

		expect(wrapper.find('.reply-to').exists()).toBe(false);
	});

	it('stay on offer under a deleted comment', async () => {
		const { wrapper } = await mountThread({ state: 'deleted' }, REPLIES);
		await toggle(wrapper);
		expect(wrapper.findAll('.replies li')).toHaveLength(3);
	});

	it('come a page at a time, with a quiet button for more', async () => {
		const { wrapper } = await mountThread({}, [HTTP_OK, { items: [reply(1, 'First.')], nextCursor: 'more' }]);
		await toggle(wrapper);
		expect(wrapper.get('.replies button.more').classes()).toContain('quiet');
	});
});
