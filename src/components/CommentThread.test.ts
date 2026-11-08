import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { comment } from '@/api/testing/fixtures';
import { HTTP_CREATED, HTTP_OK } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import type { Comment } from '@/api/types';
import CommentThread from '@/components/CommentThread.vue';
import { submitText } from '@/components/testing';
import { mountWithSession } from '@/session/testing';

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

/** What a test changes about the fixture comment. */
interface Variant {
	readonly replyCount?: number;
	readonly state?: Comment['state'];
	/** Whether the comment came without its author and its reply count, as a page of comments can bring it. */
	readonly bare?: boolean;
	/** Whether the viewer is signed in: yes, unless this says no. */
	readonly signedIn?: boolean;
}

/** The fixture comment, as `variant` changes it. */
const commentAs = ({ bare = false, ...change }: Omit<Variant, 'signedIn'>): Comment => {
	const changed = { ...PARENT, ...change };
	if (bare) {
		delete changed.author;
		delete changed.replyCount;
	}
	return changed;
};

/** The thread of the fixture comment, as `variant` changes it, whose replies the API answers with `answers` in turn. */
const mountThread = async (
	{ signedIn = true, ...variant }: Variant,
	...answers: readonly Answer[]
): Promise<Awaited<ReturnType<typeof mountWithSession>>> =>
	mountWithSession({ [REPLIES_PATH]: answers }, { path: `/watch/${PARENT.videoId}`, signedIn }, () =>
		mount(CommentThread, { props: { comment: commentAs(variant), now: NOW } }),
	);

/** Shows or hides the replies, and lets any request that makes settle. */
const toggle = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('button.toggle').trigger('click');
	await flushPromises();
};

/** Opens the comment's own reply form, saying what its field is labelled. */
const openReply = async (wrapper: VueWrapper): Promise<string> => {
	await wrapper.get('button.reply').trigger('click');
	return wrapper.get('label').text();
};

describe('comment thread', () => {
	it('offers no replies for a comment without any', async () => {
		const { wrapper } = await mountThread({ replyCount: 0 });
		expect(wrapper.find('button.toggle').exists()).toBe(false);
	});

	it('offers no replies, and a plain reply, for a comment that came without its author or count', async () => {
		const { wrapper } = await mountThread({ bare: true });
		expect(wrapper.find('button.toggle').exists()).toBe(false);
		await expect(openReply(wrapper)).resolves.toBe('Reply');
	});

	it('shows its replies when asked, and says how to hide them', async () => {
		const { wrapper, sent } = await mountThread({}, REPLIES);
		const button = wrapper.get('button.toggle');
		expect(button.text()).toBe('Show 3 replies');
		await toggle(wrapper);

		expect(sent()).toStrictEqual([`GET ${REPLIES_PATH}`]);
		expect(wrapper.findAll('.replies .text').map((text) => text.text())).toHaveLength(3);
		expect(button.attributes()).toMatchObject({ 'aria-expanded': 'true', 'aria-controls': `replies-${PARENT.id}` });
		expect(button.text()).toBe('Hide replies');
	});

	it('hides its replies, and shows them again without asking twice', async () => {
		const { wrapper, sent } = await mountThread({}, REPLIES);
		await toggle(wrapper);
		await toggle(wrapper);
		expect(wrapper.get('.replies').attributes('style')).toBe('display: none;');

		await toggle(wrapper);
		expect(wrapper.get('.replies').attributes('style')).toBeUndefined();
		expect(sent()).toHaveLength(1);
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

/** Opens the reply form with the button at `index` among the Reply buttons (0: the comment's own), and posts `text`. */
const replyWith = async (wrapper: VueWrapper, index: number, text: string): Promise<void> => {
	await wrapper.findAll('button.reply')[index]?.trigger('click');
	await submitText(wrapper, text);
};

const POSTED = { ...reply(9, 'Same here.'), id: '7e57c0de-0000-4b00-8000-000000000009' };
/** The replies the API lists once a first reply has been posted and the thread opens: none yet, as it caught up. */
const NO_REPLIES: Answer = [HTTP_OK, { items: [] }];

describe('comment thread, replying', () => {
	it('replies to the comment, naming its author, and shows the reply', async () => {
		const { wrapper, sentBodies } = await mountThread({ replyCount: 0 }, [HTTP_CREATED, POSTED], NO_REPLIES);
		await expect(openReply(wrapper)).resolves.toBe('Reply to @harbourlights');

		await replyWith(wrapper, 0, 'Same here.');
		await expect(sentBodies()).resolves.toStrictEqual([{ text: 'Same here.' }]);
		expect(wrapper.findAll('.replies .text').map((text) => text.text())).toStrictEqual(['Same here.']);
		expect(wrapper.get('button.toggle').text()).toBe('Hide replies');
	});

	it('answers a reply, saying whose it answers', async () => {
		const { wrapper, sentBodies } = await mountThread({}, REPLIES, [
			HTTP_CREATED,
			{ ...POSTED, replyToChannelId: SLOW_MILES },
		]);
		await toggle(wrapper);
		await replyWith(wrapper, 1, 'Agreed.');

		const bodies = await sentBodies();
		expect(bodies.at(-1)).toStrictEqual({ text: 'Agreed.', replyToChannelId: SLOW_MILES });
		expect(wrapper.findAll('.replies li')).toHaveLength(4);
	});

	it('says a reply is held for review', async () => {
		const { wrapper } = await mountThread({ replyCount: 0 }, [HTTP_CREATED, { ...POSTED, state: 'held' }], NO_REPLIES);
		await replyWith(wrapper, 0, 'Same here.');
		expect(wrapper.get('.replies').text()).toContain('Held for review');
	});

	it('asks a signed-out viewer to sign in before replying', async () => {
		const { wrapper, whenSignInAsked } = await mountThread({ signedIn: false });
		await wrapper.get('button.reply').trigger('click');

		await expect(whenSignInAsked()).resolves.toMatchObject({ query: { next: `/watch/${PARENT.videoId}` } });
		expect(wrapper.find('form').exists()).toBe(false);
	});

	it('offers no reply to a deleted comment', async () => {
		const { wrapper } = await mountThread({ state: 'deleted', replyCount: 0 });
		expect(wrapper.find('button.reply').exists()).toBe(false);
	});
});

describe('comment thread, reply form focus', () => {
	it('puts focus in the reply form, and back on its Reply button once cancelled', async () => {
		const { wrapper } = await mountWithSession({}, { path: `/watch/${PARENT.videoId}` }, () =>
			mount(CommentThread, { props: { comment: commentAs({ replyCount: 0 }), now: NOW }, attachTo: document.body }),
		);
		const opener = wrapper.get<HTMLButtonElement>('button.reply').element;
		opener.focus();
		await openReply(wrapper);
		await nextTick();
		expect(document.activeElement).toBe(wrapper.get('textarea').element);

		await wrapper.get('button.cancel').trigger('click');
		await nextTick();
		expect(wrapper.find('form').exists()).toBe(false);
		expect(document.activeElement).toBe(opener);
	});
});
