import { BaseApi } from '@/api/base-api';
import type { ListNotificationsData } from '@/api/generated';
import { listNotifications } from '@/api/generated/sdk.gen';
import { zListNotificationsResponse } from '@/api/generated/zod.gen';
import { openEnumParser } from '@/api/open-enum';
import type { InboxPage } from '@/api/types';

/**
 * Checks an inbox page as the spec says, but for `kind`. The spec lists the kinds as a closed set, so one kind it
 * doesn't list yet would fail every page holding one (franco-grobler/streamy-backend#10): such an entry is checked as
 * if of a known kind, then marked `other`, so it still shows. Anything else wrong still fails the page.
 */
export const parseInbox = openEnumParser({
	schema: zListNotificationsResponse,
	field: 'kind',
	standIn: 'new-subscriber',
	keepAs: 'other',
});

/** The signed-in viewer's notification inbox, read so that a kind the spec doesn't list yet can't fail a page. */
export class InboxApi extends BaseApi {
	/**
	 * A page of the inbox, newest first. The client only checks a page with its validator and keeps what arrived, so
	 * parseInbox is the transformer too: it hands back the page with unknown kinds marked.
	 */
	public async list(query: Readonly<NonNullable<ListNotificationsData['query']>> = {}): Promise<InboxPage> {
		return this.send(listNotifications, {
			query: { ...query },
			responseValidator: parseInbox,
			responseTransformer: parseInbox,
		});
	}
}
