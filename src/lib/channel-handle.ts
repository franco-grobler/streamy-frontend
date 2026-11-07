import { z } from 'zod';

import { ApiError, isConflict } from '@/api/api-error';

/** A conflict the API explains, as it says beside the 409 it answers: only a refused handle carries a reason. */
const EXPLAINED = z.object({ reason: z.string() });

/** The reasons the API gives for refusing a handle that this app has words for. */
const KNOWN = z.enum(['taken', 'reserved', 'recently-released', 'invalid']);

/** Why the API refused a handle: a reason this app knows, or `other` for one it doesn't (yet). */
export type HandleRefusal = z.infer<typeof KNOWN> | 'other';

/** The handle as the API takes it, with its leading `@`, whether or not the viewer typed one. */
export const asHandle = (typed: string): string => `@${typed.trim().replace(/^@/u, '')}`;

/**
 * Why the API refused to create a channel, when that is what `error` says: a handle it won't give, or, for a 409 with
 * no reason at all, a viewer who has a channel already (`second-channel`). Whether there is a reason tells the two
 * apart, so a reason added or renamed later still goes against the handle, as `other`.
 */
export const channelRefusal = (error: unknown): HandleRefusal | 'second-channel' | undefined => {
	const reason = error instanceof ApiError ? EXPLAINED.safeParse(error.body).data?.reason : undefined;
	if (reason !== undefined) {
		return KNOWN.safeParse(reason).data ?? 'other';
	}
	return isConflict(error) ? 'second-channel' : undefined;
};
