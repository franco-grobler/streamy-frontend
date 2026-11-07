import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { comment } from '@/api/testing/fixtures';
import CommentItem from '@/components/CommentItem.vue';
import { withRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T09:30:00Z');

/** The fixture comment, as it first renders. */
const mountDefault = (): VueWrapper => mount(CommentItem, { props: { comment: comment(), now: NOW }, ...withRouter() });

const textsOf = (wrapper: VueWrapper, selector: string): readonly string[] =>
	wrapper.findAll(`${selector} > *`).map((part) => part.text());

describe('comment item', () => {
	it('shows its author, age, text, likes and replies', () => {
		const wrapper = mountDefault();

		expect(wrapper.get('.avatar').attributes()).toMatchObject({ src: comment().author?.avatarUrl, alt: '' });
		expect(textsOf(wrapper, '.byline')).toStrictEqual(['Harbour Lights', '@harbourlights', '2 days ago']);
		expect(wrapper.get('time').attributes('datetime')).toBe(comment().createdAt);
		expect(wrapper.get('.text').text()).toBe('The light on the water at 4:10 is unreal.');
		expect(textsOf(wrapper, '.counts')).toStrictEqual(['42 likes', '3 replies']);
	});

	it("links its author's name to their channel", () => {
		const wrapper = mountDefault();
		expect(wrapper.get('.author a').attributes('href')).toBe('/@harbourlights');
	});

	it('says when it was pinned or hearted by the creator, or edited', () => {
		const wrapper = mount(CommentItem, {
			props: { comment: { ...comment(), pinned: true, hearted: true, edited: true }, now: NOW },
			...withRouter(),
		});

		expect(textsOf(wrapper, '.marks')).toStrictEqual(['Pinned by the creator', 'Hearted by the creator']);
		expect(textsOf(wrapper, '.byline')).toContain('(edited)');
	});
});

describe('comment item, with parts missing', () => {
	it('leaves out the avatar, marks and reply count it does not have', () => {
		const wrapper = mount(CommentItem, {
			props: {
				comment: {
					...comment(),
					author: { handle: '@harbourlights', title: 'Harbour Lights' },
					replyCount: 0,
				},
				now: NOW,
			},
			...withRouter(),
		});

		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.find('.marks').exists()).toBe(false);
		expect(textsOf(wrapper, '.counts')).toStrictEqual(['42 likes']);
	});

	it('names an unknown channel when its author could not be fetched', () => {
		const anonymous = { ...comment() };
		delete anonymous.author;
		const wrapper = mount(CommentItem, { props: { comment: anonymous, now: NOW }, ...withRouter() });

		expect(textsOf(wrapper, '.byline')).toStrictEqual(['Unknown channel', '2 days ago']);
	});

	it('keeps its place once deleted, without its author or text', () => {
		const wrapper = mount(CommentItem, {
			props: { comment: { ...comment(), state: 'deleted' }, now: NOW },
			...withRouter(),
		});

		expect(wrapper.text()).toBe('This comment was deleted.');
	});
});
