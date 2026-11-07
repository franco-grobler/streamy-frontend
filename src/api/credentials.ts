import { z } from 'zod';

import { zCreateTokenBody, zRegisterBody } from '@/api/generated/zod.gen';

/**
 * Whether the API would check these credentials at all. A username or password outside what it accepts (a password
 * shorter than it allows, say) can match no account, so a caller can say so without asking.
 */
export const couldBeCredentials = (username: string, password: string): boolean =>
	zCreateTokenBody.safeParse({ username, password }).success;

const ACCOUNT_FIELDS = ['displayName', 'username', 'password'] as const;

/** A field of a new account. */
export type AccountField = (typeof ACCOUNT_FIELDS)[number];

/** A new account, as the API registers it. */
interface NewAccount {
	readonly displayName: string;
	readonly username: string;
	readonly password: string;
}

/** An account the API would refuse to register outright (a blank name, say), found before asking it. */
export class RefusedAccountError extends Error {
	/** The fields at fault. */
	public readonly fields: readonly AccountField[];

	public constructor(fields: readonly AccountField[]) {
		super(`The API would refuse to register an account with these fields: ${fields.join(', ')}.`);
		this.name = 'RefusedAccountError';
		this.fields = fields;
	}
}

/** Throws a RefusedAccountError, naming the fields at fault, when the API would refuse to register `account`. */
export const checkRegistrable = (account: NewAccount): void => {
	const { error } = zRegisterBody.safeParse(account);
	if (error !== undefined) {
		const { fieldErrors } = z.flattenError(error);
		throw new RefusedAccountError(ACCOUNT_FIELDS.filter((field) => fieldErrors[field] !== undefined));
	}
};
