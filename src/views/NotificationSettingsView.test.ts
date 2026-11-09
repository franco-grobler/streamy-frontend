import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import ChannelBells from '@/components/ChannelBells.vue';
import { failureHeading, submitForm, tryAgain } from '@/components/testing';
import { savingPage } from '@/router/testing';
import { formProblem, signedOutAt } from '@/session/testing';
import NotificationSettingsView from '@/views/NotificationSettingsView.vue';

const PATH = '/users/me/notification-preferences';
const SAVED: Answer = [HTTP_OK, { defaultLevel: 'all' }];
const PREFERENCES = { defaultLevel: 'all', kinds: { 'comment-flagged': false }, push: true, email: false };

/** The notification settings, with the saved ones answered by `loaded`, then saving answered by `saving` in turn. */
const mountSettings = savingPage(PATH, () =>
	// The channels' bells have their own tests, and ask for their own data.
	mount(NotificationSettingsView, { global: { stubs: { ChannelBells: true } } }),
);

/** The saved settings, sent back unchanged, with saving answered by `saving`. */
const resaved = async (saving: Answer): Promise<VueWrapper> => {
	const { wrapper } = await mountSettings([[HTTP_OK, PREFERENCES]], saving);
	await submitForm(wrapper);
	return wrapper;
};

const checked = (wrapper: VueWrapper, name: string): readonly boolean[] =>
	wrapper.findAll<HTMLInputElement>(`input[name="${name}"]`).map((input) => input.element.checked);

describe('notification settings', () => {
	it('need signing in', async () => {
		const { router } = await signedOutAt('/settings/notifications');
		expect(router.currentRoute.value.fullPath).toBe('/sign-in?next=/settings/notifications');
	});

	it('start from the saved settings', async () => {
		const { wrapper } = await mountSettings([[HTTP_OK, PREFERENCES]]);

		expect(checked(wrapper, 'defaultLevel')).toStrictEqual([true, false, false]);
		expect(checked(wrapper, 'comment-flagged')).toStrictEqual([false]);
		expect(checked(wrapper, 'comment-reply')).toStrictEqual([true]);
		expect([...checked(wrapper, 'push'), ...checked(wrapper, 'email')]).toStrictEqual([true, false]);
	});

	it('deliver every kind, to devices and not by email, until told otherwise', async () => {
		const { wrapper } = await mountSettings([SAVED]);

		expect(checked(wrapper, 'comment-flagged')).toStrictEqual([true]);
		expect(checked(wrapper, 'push')).toStrictEqual([true]);
		expect(checked(wrapper, 'email')).toStrictEqual([false]);
	});

	it('save every setting at once, and say so', async () => {
		const { wrapper, saves } = await mountSettings([[HTTP_OK, PREFERENCES]], SAVED);
		await wrapper.findAll('input[name="defaultLevel"]')[1]?.setValue(true);
		await wrapper.get('input[name="comment-reply"]').setValue(false);
		await wrapper.get('input[name="push"]').setValue(false);
		await wrapper.get('input[name="email"]').setValue(true);
		await submitForm(wrapper);

		await expect(saves()).resolves.toStrictEqual([
			{
				defaultLevel: 'personalised',
				kinds: {
					'video-published': true,
					'comment-reply': false,
					'comment-on-video': true,
					'comment-flagged': false,
					'transcode-failed': true,
					'new-subscriber': true,
				},
				push: false,
				email: true,
			},
		]);
		expect(wrapper.get('[role="status"]').text()).toBe('Saved.');
	});
});

describe('notification settings, after saving', () => {
	it('keep a kind they do not list, turned off elsewhere, off', async () => {
		const elsewhere = { ...PREFERENCES, kinds: { 'comment-flagged': false, 'live-started': false } };
		const { wrapper, saves } = await mountSettings([[HTTP_OK, elsewhere]], SAVED);
		await submitForm(wrapper);

		await expect(saves()).resolves.toMatchObject([{ kinds: { 'live-started': false, 'comment-flagged': false } }]);
	});

	it('stop saying "Saved." once something changes', async () => {
		const wrapper = await resaved(SAVED);
		await wrapper.get('input[name="email"]').setValue(true);

		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});
});

describe("notification settings, each channel's bell", () => {
	it('hand the channels the default, as loaded and then as saved', async () => {
		const { wrapper } = await mountSettings([[HTTP_OK, PREFERENCES]], [HTTP_OK, { defaultLevel: 'none' }]);
		const bells = wrapper.getComponent(ChannelBells);
		expect(bells.props()).toStrictEqual({ defaultLevel: 'all' });

		await wrapper.findAll('input[name="defaultLevel"]')[2]?.setValue(true);
		await submitForm(wrapper);
		expect(bells.props()).toStrictEqual({ defaultLevel: 'none' });
	});

	it('hand them none while the settings cannot be loaded', async () => {
		const { wrapper } = await mountSettings([UNAVAILABLE]);
		expect(wrapper.getComponent(ChannelBells).props()).toStrictEqual({ defaultLevel: undefined });
	});
});

describe('notification settings, quiet hours', () => {
	it('save both times, in the time zone they were set in', async () => {
		const { wrapper, saves } = await mountSettings([[HTTP_OK, { ...PREFERENCES, timeZone: 'Europe/London' }]], SAVED);
		await wrapper.get('input[name="quietHoursStart"]').setValue('22:00');
		await wrapper.get('input[name="quietHoursEnd"]').setValue('07:00');
		await submitForm(wrapper);

		await expect(saves()).resolves.toMatchObject([
			{ quietHoursStart: '22:00', quietHoursEnd: '07:00', timeZone: 'Europe/London' },
		]);
		expect(wrapper.text()).toContain('in Europe/London');
	});

	it('keep the time zone when they are cleared', async () => {
		const quiet = { quietHoursStart: '22:00', quietHoursEnd: '07:00', timeZone: 'Europe/London' };
		const { wrapper, saves } = await mountSettings([[HTTP_OK, { ...PREFERENCES, ...quiet }]], SAVED);
		await wrapper.get('input[name="quietHoursStart"]').setValue('');
		await wrapper.get('input[name="quietHoursEnd"]').setValue('');
		await submitForm(wrapper);

		const [sent] = await saves();
		expect(sent).toMatchObject({ timeZone: 'Europe/London' });
		expect(sent).not.toHaveProperty('quietHoursStart');
	});

	it('ask for both times, or neither, before saving', async () => {
		const { wrapper, saves } = await mountSettings([[HTTP_OK, PREFERENCES]]);
		await wrapper.get('input[name="quietHoursStart"]').setValue('22:00');
		await submitForm(wrapper);

		expect(wrapper.get('.field-error').text()).toBe('Set both times, or neither.');
		await expect(saves()).resolves.toStrictEqual([]);
	});
});

describe('notification settings, when something fails', () => {
	it('say the settings could not be saved', async () => {
		const wrapper = await resaved(UNAVAILABLE);
		expect(formProblem(wrapper)).toBe('Your settings could not be saved. Try again in a moment.');
	});

	it('say the settings could not be loaded, and try again', async () => {
		const { wrapper } = await mountSettings([UNAVAILABLE, [HTTP_OK, PREFERENCES]]);
		expect(failureHeading(wrapper)).toBe('The notification settings could not be loaded');

		await tryAgain(wrapper);
		expect(wrapper.find('form').exists()).toBe(true);
	});
});
