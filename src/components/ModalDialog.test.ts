import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import ModalDialog from '@/components/ModalDialog.vue';

/** A dialog titled "Rename", `open` from the start or not, in the document so it can take focus. */
const mountDialog = async (open: boolean): Promise<VueWrapper> => {
	const wrapper = mount(ModalDialog, {
		props: { title: 'Rename', open },
		slots: { default: () => h('p', 'Pick a name.') },
		attachTo: document.body,
	});
	await flushPromises();
	return wrapper;
};

describe('modal dialog', () => {
	it('opens when it is mounted already open, its heading taking focus', async () => {
		const wrapper = await mountDialog(true);

		expect(wrapper.get('dialog').attributes()).toHaveProperty('open');
		expect(wrapper.get('dialog p').text()).toBe('Pick a name.');
		expect(document.activeElement).toBe(wrapper.get('h2').element);
	});

	it('stays closed when mounted closed, and opens once it is asked to', async () => {
		const wrapper = await mountDialog(false);
		expect(wrapper.get('dialog').attributes()).not.toHaveProperty('open');

		await wrapper.setProps({ open: true });
		await flushPromises();
		expect(wrapper.get('dialog').attributes()).toHaveProperty('open');
	});
});
