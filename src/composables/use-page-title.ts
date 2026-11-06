import { watchEffect } from 'vue';

import { documentTitle } from '@/router';

/** Titles the document after `title` once it is known, as the router titles it after a route's fixed title. */
export const usePageTitle = (title: () => string | undefined): void => {
	watchEffect(() => {
		const known = title();
		if (known !== undefined) {
			document.title = documentTitle(known);
		}
	});
};
