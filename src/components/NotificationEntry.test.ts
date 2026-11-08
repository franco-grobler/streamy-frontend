import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { inboxEntry } from '@/api/testing/fixtures';
import type { InboxEntry } from '@/api/types';
import NotificationEntry from '@/components/NotificationEntry.vue';
import { withRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T09:00:00Z');

const { videoId: _video, channelId: _channel, thumbnailUrl: _thumbnail, ...UNLINKED } = inboxEntry(1);
const { title: _title, ...UNTITLED } = UNLINKED;

describe('notification entry', () => {
	it.each([
		['its title', UNLINKED, 'Night swim in the Atlantic'],
		['what kind it is, without a title', UNTITLED, 'New video'],
	])(
		'shows a notification it cannot link anywhere as plain text, headed by %s',
		(_case, entry: Readonly<InboxEntry>, heading) => {
			const wrapper = mount(NotificationEntry, { props: { entry, read: true, now: NOW }, ...withRouter() });

			expect(wrapper.find('a').exists()).toBe(false);
			expect(wrapper.find('img').exists()).toBe(false);
			expect(wrapper.get('p.card-title').text()).toBe(heading);
		},
	);
});
