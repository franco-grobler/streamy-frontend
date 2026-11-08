import { StreamyApi } from '@/api/domains/streamy-api.gen';
import type { Client } from '@/api/generated/client';
import { InboxApi } from '@/api/inbox-api';
import { TrafficApi } from '@/api/traffic-api';

/**
 * The Streamy API as this app uses it: the generated domains, and the inbox and a video's traffic sources read
 * leniently (see InboxApi and TrafficApi).
 */
export class AppApi extends StreamyApi {
	public readonly inbox: InboxApi;
	public readonly traffic: TrafficApi;

	public constructor(client: Client) {
		super(client);
		this.inbox = new InboxApi(client);
		this.traffic = new TrafficApi(client);
	}
}
