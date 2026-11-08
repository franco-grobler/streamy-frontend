import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/api-error';
import { comment } from '@/api/testing/fixtures';
import { HTTP_BAD_REQUEST, HTTP_FORBIDDEN } from '@/api/testing/http';
import type { Comment } from '@/api/types';
import CommentForm from '@/components/CommentForm.vue';
import { submitText } from '@/components/testing';
import { formProblem } from '@/session/testing';

type Post = (text: string) => Promise<Comment>;

/** The form, posting with `post`, once `text` has been typed and sent. */
const sendWith = async (post: Post, text = '  The light at 4:10.  '): Promise<VueWrapper> => {
	const wrapper = mount(CommentForm, { props: { label: 'Add a comment', submitLabel: 'Comment', post } });
	await submitText(wrapper, text);
	return wrapper;
};

describe('comment form', () => {
	it('is a labelled text area as long as the API allows, and a button', () => {
		const wrapper = mount(CommentForm, {
			props: { label: 'Add a comment', submitLabel: 'Comment', post: vi.fn<Post>() },
		});

		expect(wrapper.get('label').text()).toBe('Add a comment');
		expect(wrapper.get('textarea').attributes()).toMatchObject({ maxlength: '10000', required: '' });
		expect(wrapper.get('button').text()).toBe('Comment');
	});

	it('posts the text, trimmed, then empties the field and hands on the comment', async () => {
		const post = vi.fn<Post>().mockResolvedValue(comment());
		const wrapper = await sendWith(post);

		expect(post).toHaveBeenCalledWith('The light at 4:10.');
		expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('');
		expect(wrapper.emitted('posted')).toStrictEqual([[comment()]]);
	});

	it('says text of nothing but spaces needs writing, against the field, and sends nothing', async () => {
		const post = vi.fn<Post>();
		const wrapper = await sendWith(post, '   ');

		expect(wrapper.get('.field-error').text()).toBe('Write something first.');
		expect(formProblem(wrapper)).toBe('Some details need changing.');
		expect(post).not.toHaveBeenCalled();
	});

	it('says what the API found wrong with the text, against it', async () => {
		const refused = new ApiError(HTTP_BAD_REQUEST, { message: 'Invalid.', fields: { text: ['must not be blank'] } });
		const wrapper = await sendWith(vi.fn<Post>().mockRejectedValue(refused));

		expect(wrapper.get('.field-error').text()).toBe('must not be blank');
		expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('  The light at 4:10.  ');
	});

	it.each([
		[new ApiError(HTTP_FORBIDDEN, { message: 'Comments are disabled.' }), 'Comments are turned off on this channel'],
		[new TypeError('Failed to fetch'), 'Your comment could not be posted.'],
	])('says so when the comment is refused or cannot be sent (%s)', async (refusal: Readonly<Error>, problem) => {
		const wrapper = await sendWith(vi.fn<Post>().mockRejectedValue(refusal));
		expect(formProblem(wrapper)).toContain(problem);
	});
});
