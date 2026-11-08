import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { comment } from '@/api/testing/fixtures';
import { HTTP_OK } from '@/api/testing/http';
import CommentRating from '@/components/CommentRating.vue';
import { mountWithSession } from '@/session/testing';

const COMMENT = comment();

describe('comment rating', () => {
	it('rates the comment, and takes the rating back', async () => {
		const { wrapper, sentRequests } = await mountWithSession(
			{
				[`/comments/${COMMENT.id}/rating`]: [
					[HTTP_OK, { ...COMMENT, likes: 43, viewerRating: 'like' }],
					[HTTP_OK, { ...COMMENT, likes: 42 }],
				],
			},
			{ path: `/watch/${COMMENT.videoId}` },
			() => mount(CommentRating, { props: { comment: COMMENT } }),
		);
		const like = wrapper.get('button');
		await like.trigger('click');
		await flushPromises();
		expect(like.attributes('aria-pressed')).toBe('true');
		expect(like.text()).toBe('Like 43');

		await like.trigger('click');
		await flushPromises();
		expect(sentRequests().map((request) => request.method)).toStrictEqual(['PUT', 'DELETE']);
		expect(like.attributes('aria-pressed')).toBe('false');
	});
});
