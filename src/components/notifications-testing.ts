import { mount } from '@vue/test-utils';

import type { Routes } from '@/api/testing/stub-fetch';
import NotificationsMenu from '@/components/NotificationsMenu.vue';
import { type MountedWithSession, mountWithSession } from '@/session/testing';

/** The notifications menu for someone signed in, on the home page, attached so focus can move. */
export const mountNotifications = async (routes: Routes): Promise<MountedWithSession> =>
	mountWithSession(routes, { path: '/' }, () => mount(NotificationsMenu, { attachTo: document.body }));
