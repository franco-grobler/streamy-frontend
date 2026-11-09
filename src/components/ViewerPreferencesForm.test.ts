import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { viewerPreferences } from '@/api/testing/fixtures';
import { HTTP_BAD_REQUEST, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import type { ViewerPreferences } from '@/api/types';
import { submitForm, valueOf } from '@/components/testing';
import ViewerPreferencesForm from '@/components/ViewerPreferencesForm.vue';
import { formProblem } from '@/session/testing';

const SAVED: Answer = [HTTP_OK, viewerPreferences()];

/** The form, starting from `preferences`, with saving answered by `saving` in turn. */
const mountForm = async (
	preferences: Readonly<ViewerPreferences>,
	...saving: readonly Answer[]
): Promise<MountedWithApi> =>
	mountWithApi({ '/users/me/preferences': saving }, () => mount(ViewerPreferencesForm, { props: { preferences } }));

const checked = (wrapper: MountedWithApi['wrapper'], name: string): boolean =>
	wrapper.get<HTMLInputElement>(`[name="${name}"]`).element.checked;

describe('viewer preferences', () => {
	it('start from the saved language and region, and name them', async () => {
		const { wrapper } = await mountForm(viewerPreferences());

		expect(valueOf(wrapper, 'language')).toBe('en-GB');
		expect(valueOf(wrapper, 'region')).toBe('ZA');
		expect(wrapper.text()).toContain('British English: a language tag');
		expect(wrapper.text()).toContain('South Africa');
	});

	it('start from the saved choices', async () => {
		const { wrapper } = await mountForm(viewerPreferences());

		expect([checked(wrapper, 'restrictedMode'), checked(wrapper, 'autoplay')]).toStrictEqual([false, true]);
		expect(valueOf(wrapper, 'defaultQuality')).toBe('720p');
		expect(valueOf(wrapper, 'defaultPlaybackRate')).toBe('1.5');
	});

	it('offer every speed the API allows, from a quarter to double', async () => {
		const { wrapper } = await mountForm(viewerPreferences());
		const speeds = wrapper.findAll('[name="defaultPlaybackRate"] option').map((option) => option.text());
		expect(speeds).toStrictEqual(['0.25x', '0.5x', '0.75x', 'normal speed', '1.25x', '1.5x', '1.75x', '2x']);
	});

	it('offer a saved speed between the steps too, chosen', async () => {
		const { wrapper } = await mountForm({ ...viewerPreferences(), defaultPlaybackRate: 1.1 });
		const speeds = wrapper.findAll('[name="defaultPlaybackRate"] option').map((option) => option.text());

		expect(speeds.slice(3, 6)).toStrictEqual(['normal speed', '1.1x', '1.25x']);
		expect(valueOf(wrapper, 'defaultPlaybackRate')).toBe('1.1');
	});

	it('fall back to the hint while the region is not two letters', async () => {
		const { wrapper } = await mountForm(viewerPreferences());
		await wrapper.get('[name="region"]').setValue('Z');
		expect(wrapper.text()).toContain('Two letters, such as GB or ZA: what is trending where.');
	});
});

describe('viewer preferences, restricted mode', () => {
	it('say restricted mode applies at once, and nothing uses the rest yet', async () => {
		const { wrapper } = await mountForm(viewerPreferences());
		expect(wrapper.get('form > p.secondary').text()).toBe(
			"Restricted mode applies as soon as it is saved. The rest are saved with your account, but nothing uses them yet: for now they don't change what you see or how videos play.",
		);
	});

	it('say what restricted mode hides, beside it', async () => {
		const { wrapper } = await mountForm(viewerPreferences());
		const setting = wrapper
			.findAll('label')
			.find((label) => label.find('[name="restrictedMode"]').exists())
			?.text();

		expect(setting).toContain('Hides videos their creators marked age-restricted');
		expect(setting).toContain('In your own playlists they show as unavailable');
	});
});

describe('viewer preferences, saved', () => {
	it('save every one, trimmed, with the region in capitals', async () => {
		const { wrapper, sentBodies } = await mountForm(viewerPreferences(), SAVED);
		await wrapper.get('[name="language"]').setValue(' pt-BR ');
		await wrapper.get('[name="region"]').setValue(' gb ');
		await wrapper.get('[name="restrictedMode"]').setValue(true);
		await wrapper.get('[name="autoplay"]').setValue(false);
		await wrapper.get('[name="defaultQuality"]').setValue('1080p');
		await wrapper.get('[name="defaultPlaybackRate"]').setValue('2');
		await submitForm(wrapper);

		await expect(sentBodies()).resolves.toStrictEqual([
			{
				language: 'pt-BR',
				region: 'GB',
				restrictedMode: true,
				autoplay: false,
				defaultQuality: '1080p',
				defaultPlaybackRate: 2,
			},
		]);
		expect(wrapper.get('[role="status"]').text()).toBe('Saved.');
	});

	it('start at the best quality and normal speed when neither is saved', async () => {
		const { language, region, restrictedMode, autoplay } = viewerPreferences();
		const { wrapper, sentBodies } = await mountForm({ language, region, restrictedMode, autoplay }, SAVED);
		await submitForm(wrapper);

		await expect(sentBodies()).resolves.toStrictEqual([
			{ language, region, restrictedMode, autoplay, defaultQuality: 'auto', defaultPlaybackRate: 1 },
		]);
	});
});

describe('viewer preferences, kept', () => {
	it('keep a preference the form does not show as it is', async () => {
		const elsewhere = { ...viewerPreferences(), captionsLanguage: 'fr' };
		const { wrapper, sentBodies } = await mountForm(elsewhere, SAVED);
		await submitForm(wrapper);

		await expect(sentBodies()).resolves.toMatchObject([{ captionsLanguage: 'fr', language: 'en-GB' }]);
	});
});

describe('viewer preferences, when saving fails', () => {
	it('say what the API found wrong, under the field it names', async () => {
		const refused: Answer = [HTTP_BAD_REQUEST, { message: 'Invalid.', fields: { language: ['unknown language'] } }];
		const { wrapper } = await mountForm(viewerPreferences(), refused);
		await submitForm(wrapper);

		expect(wrapper.get('.field-error').text()).toBe('unknown language');
		expect(formProblem(wrapper)).toBe('Some details need changing.');
	});

	it('say they could not be saved, and not that they were', async () => {
		const { wrapper } = await mountForm(viewerPreferences(), UNAVAILABLE);
		await submitForm(wrapper);
		expect(formProblem(wrapper)).toBe('Your preferences could not be saved. Try again in a moment.');
		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});
});
