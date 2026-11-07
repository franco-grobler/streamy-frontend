import { nextTick, onUnmounted, watchEffect } from 'vue';
import { useRouter } from 'vue-router';

import { documentTitle } from '@/router';

/** Titles the document after `title` once it is known, as the router titles it after a route's fixed title. */
export const usePageTitle = (title: () => string | undefined): void => {
	let mounted = true;
	const apply = (): void => {
		const known = title();
		if (known !== undefined) {
			document.title = documentTitle(known);
		}
	};
	watchEffect(apply);
	/*
	 * The router retitles the document after every navigation, one that keeps this page too, such as moving between its
	 * tabs: the page's own title goes back on after it. A navigation that leaves the page keeps the router's title, or
	 * the next page's: by the time the new page has rendered, this one is gone.
	 */
	const stopRetitling = useRouter().afterEach(async () => {
		await nextTick();
		if (mounted) {
			apply();
		}
	});
	onUnmounted(() => {
		mounted = false;
		stopRetitling();
	});
};
