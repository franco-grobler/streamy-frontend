import { StreamyApi } from '@/api/domains/streamy-api.gen';
import type { Client } from '@/api/generated/client';
import { InboxApi } from '@/api/inbox-api';

/** The Streamy API as this app uses it: the generated domains, and the inbox read leniently (see InboxApi). */
export class AppApi extends StreamyApi {
	public readonly inbox: InboxApi;

	public constructor(client: Client) {
		super(client);
		this.inbox = new InboxApi(client);
	}
}
