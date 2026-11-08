import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import { parseInbox } from '@/api/inbox-api';
import { inboxEntry } from '@/api/testing/fixtures';

const KNOWN = inboxEntry(1);

describe(parseInbox, () => {
	it('takes a page as the spec describes it, as it is', async () => {
		await expect(parseInbox({ items: [KNOWN] })).resolves.toStrictEqual({ items: [KNOWN] });
	});

	it('keeps an entry of a kind the spec does not list yet, as `other`, with the rest checked', async () => {
		const page = await parseInbox({ items: [KNOWN, { ...inboxEntry(2), kind: 'live-started' }] });
		expect(page).toMatchObject({ items: [{ kind: 'video-published' }, { kind: 'other', title: KNOWN.title }] });
	});

	it('still fails a page with anything wrong but a kind', async () => {
		await expect(parseInbox({ items: [{ ...KNOWN, read: 'no' }] })).rejects.toBeInstanceOf(ZodError);
	});

	it('still fails a page whose entry of an unknown kind has something else wrong', async () => {
		const broken = { ...KNOWN, kind: 'live-started', createdAt: 'yesterday' };
		await expect(parseInbox({ items: [broken] })).rejects.toBeInstanceOf(ZodError);
	});
});
