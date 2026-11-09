import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { ownProfile, studioVideo } from '@/api/testing/fixtures';
import {
	HTTP_BAD_REQUEST,
	HTTP_FORBIDDEN,
	HTTP_NO_CONTENT,
	HTTP_NOT_FOUND,
	HTTP_OK,
	UNAVAILABLE,
} from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { pressButton, submitForm, valueOf } from '@/components/testing';
import { RouteName } from '@/router/routes';
import { type FormPage, formProblem, mountWithSession } from '@/session/testing';
import StudioVideoView from '@/views/StudioVideoView.vue';

const CATEGORY = { id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', name: 'Sport', slug: 'sport' };
const VIDEO = { ...studioVideo(1, 'ready', 'unlisted'), description: 'A long take.', tags: ['sea', 'dawn'] };
const VIDEO_PATH = `/videos/${VIDEO.id}`;
const LOADED: Answer = [HTTP_OK, VIDEO];

/** The edit page of VIDEO, the API answering from `routes`, and the categories it offers. */
const mountPage = async (routes: Routes): Promise<FormPage> => {
	const { wrapper, router, sentBodies } = await mountWithSession(
		{ '/categories': [[HTTP_OK, { items: [CATEGORY] }]], ...routes },
		{ path: '/' },
		() => mount(StudioVideoView, { props: { id: VIDEO.id }, attachTo: document.body }),
	);
	return { wrapper, replace: vi.spyOn(router, 'replace'), sentBodies };
};

/** Asks to delete the video, and says yes. */
const deleteForGood = async (wrapper: VueWrapper): Promise<void> => {
	await pressButton(wrapper, 'Delete video…', '.delete');
	await pressButton(wrapper, 'Delete video', 'dialog[open]');
};

describe('studio video page', () => {
	it('shows where the video is, and its details to edit', async () => {
		const { wrapper } = await mountPage({ [VIDEO_PATH]: [LOADED] });

		expect(wrapper.get('.facts').text()).toBe('Ready to publishUnlisted');
		expect(valueOf(wrapper, 'title')).toBe('Video 1');
		expect(valueOf(wrapper, 'description')).toBe('A long take.');
		expect(valueOf(wrapper, 'tags')).toBe('sea, dawn');
		expect(wrapper.get('option').text()).toBe('None');
	});

	it("says when the video is someone else's, or gone", async () => {
		const { wrapper } = await mountPage({ [VIDEO_PATH]: [[HTTP_NOT_FOUND, { message: 'Not yours.' }]] });

		expect(wrapper.find('form').exists()).toBe(false);
		expect(wrapper.text()).toContain('This video isn');
	});
});

describe('studio video page, saving the details', () => {
	it('keeps the category a video has, which can change but not go', async () => {
		const { wrapper } = await mountPage({ [VIDEO_PATH]: [[HTTP_OK, { ...VIDEO, categoryId: CATEGORY.id }]] });

		expect(valueOf(wrapper, 'category')).toBe(CATEGORY.id);
		expect(wrapper.find('option[value=""]').exists()).toBe(false);
	});

	it('saves them, and shows what was saved', async () => {
		const saved = { ...VIDEO, title: 'Sea swim', categoryId: CATEGORY.id, tags: ['sea'] };
		const { wrapper, sentBodies } = await mountPage({ [VIDEO_PATH]: [LOADED, [HTTP_OK, saved]] });
		await wrapper.get('textarea').setValue('  ');
		await wrapper.get('select').setValue(CATEGORY.id);
		await submitForm(wrapper, { title: ' Sea swim ', tags: 'sea, , sea' });

		await expect(sentBodies()).resolves.toStrictEqual([
			{ title: 'Sea swim', description: '', tags: ['sea'], categoryId: CATEGORY.id, ageRestricted: false },
		]);
		expect(wrapper.get('[role="status"]').text()).toBe('Details saved.');
		// Once a video has a category, the API can change it but not take it away.
		expect(wrapper.find('option[value=""]').exists()).toBe(false);
	});

	it.each([
		[
			'against the fields the API named',
			[HTTP_BAD_REQUEST, { message: 'Bad.', fields: { title: ['too long'] } }],
			'Some details need changing.',
		],
		['above the form when it named none', UNAVAILABLE, 'The details could not be saved. Try again in a moment.'],
	] as const)('says what went wrong %s', async (_case, answer, problem) => {
		const { wrapper } = await mountPage({
			[VIDEO_PATH]: [[HTTP_OK, { ...studioVideo(1, 'draft'), description: undefined }], answer],
		});
		await submitForm(wrapper, {});

		expect(formProblem(wrapper)).toBe(problem);
		expect(wrapper.find('[role="status"]').exists()).toBe(false);
		expect(valueOf(wrapper, 'tags')).toBe('');
	});
});

describe('studio video page, age restriction', () => {
	it('shows the saved state, in the facts and the details', async () => {
		const { wrapper } = await mountPage({ [VIDEO_PATH]: [[HTTP_OK, { ...VIDEO, ageRestricted: true }]] });

		expect(wrapper.get('.facts').text()).toBe('Ready to publishUnlistedAge-restricted');
		expect(wrapper.get<HTMLInputElement>('input[name="ageRestricted"]').element.checked).toBe(true);
	});

	it('saves a change to it, and shows the state the API saved', async () => {
		const { wrapper, sentBodies } = await mountPage({
			[VIDEO_PATH]: [LOADED, [HTTP_OK, { ...VIDEO, ageRestricted: true }]],
		});
		await wrapper.get('input[name="ageRestricted"]').setValue(true);
		await submitForm(wrapper, {});

		await expect(sentBodies()).resolves.toStrictEqual([expect.objectContaining({ ageRestricted: true })]);
		expect(wrapper.get('.facts').text()).toContain('Age-restricted');
	});
});

describe('studio video page, before saving the details', () => {
	it('asks for a title, without asking the API, when it is nothing but spaces', async () => {
		const { wrapper, sentBodies } = await mountPage({ [VIDEO_PATH]: [LOADED] });
		await submitForm(wrapper, { title: '   ' });

		expect(wrapper.get('.field-error').text()).toBe('Enter a title.');
		expect(formProblem(wrapper)).toBe('Some details need changing.');
		await expect(sentBodies()).resolves.toStrictEqual([]);
	});

	it("forgets the channel this browser had down as the viewer's, and goes to the studio, when the video is not theirs", async () => {
		const key = `streamy.own-channel.${ownProfile().id}`;
		localStorage.setItem(key, 'someone-elses-channel');
		const { wrapper, replace } = await mountPage({
			[VIDEO_PATH]: [LOADED, [HTTP_FORBIDDEN, { message: 'Not yours.' }]],
			'/users/me': [[HTTP_OK, ownProfile()]],
		});
		await submitForm(wrapper, {});

		expect(replace).toHaveBeenCalledWith({ name: RouteName.Studio });
		expect(localStorage.getItem(key)).toBeNull();
	});
});

describe('studio video page, deleting the video', () => {
	it('asks first, and keeps the video when told to', async () => {
		const { wrapper, sentBodies } = await mountPage({ [VIDEO_PATH]: [LOADED] });
		await pressButton(wrapper, 'Delete video…', '.delete');
		expect(wrapper.get('dialog[open] h2').text()).toBe('Delete “Video 1”?');

		await pressButton(wrapper, 'Keep it', 'dialog[open]');
		expect(wrapper.find('dialog[open]').exists()).toBe(false);
		await expect(sentBodies()).resolves.toStrictEqual([]);
	});

	it('deletes it once confirmed, and goes back to the studio', async () => {
		const { wrapper, replace } = await mountPage({ [VIDEO_PATH]: [LOADED, [HTTP_NO_CONTENT]] });
		await deleteForGood(wrapper);

		expect(replace).toHaveBeenCalledWith({ name: RouteName.Studio });
	});

	it('says when it could not be deleted, and why', async () => {
		const { wrapper, replace } = await mountPage({ [VIDEO_PATH]: [LOADED, UNAVAILABLE] });
		await deleteForGood(wrapper);

		expect(wrapper.get('dialog[open] [role="alert"]').text()).toBe(
			'The video could not be deleted. Try again in a moment.',
		);
		expect(replace).not.toHaveBeenCalled();
	});

	it('goes back to the studio when the video was already gone, deleted in another tab, say', async () => {
		const { wrapper, replace } = await mountPage({
			[VIDEO_PATH]: [LOADED, [HTTP_NOT_FOUND, { message: 'No such video.' }]],
		});
		await deleteForGood(wrapper);

		expect(replace).toHaveBeenCalledWith({ name: RouteName.Studio });
	});
});
