import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import BarList from '@/components/BarList.vue';

describe('bar list', () => {
	it('keeps each row apart when labels repeat', async () => {
		const warn = vi.spyOn(console, 'warn');
		const wrapper: VueWrapper = mount(BarList, {
			props: { title: 'Views by language', points: [{ label: 'XX', value: 1 }], format: String },
		});
		// Two codes no name is known for, among new rows: Vue can only keep them apart by a key of their own.
		const codes = ['PT', 'XX', 'XX', 'ZA'].map((label, index) => ({ label, value: 10 - index }));
		await wrapper.setProps({ points: codes });

		expect(wrapper.findAll('.bar-row').map((row) => row.text())).toStrictEqual(['PT10', 'XX9', 'XX8', 'ZA7']);
		expect(warn).not.toHaveBeenCalled();
	});
});
