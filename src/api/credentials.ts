import { z } from 'zod';

import {
	zCreateCaptionBody,
	zCreateChannelBody,
	zCreateCommentBody,
	zCreatePlaylistBody,
	zCreateTokenBody,
	zCreateVideoBody,
	zRegisterBody,
	zUpdateChannelBody,
	zUpdateOwnProfileBody,
	zUpdateVideoBody,
} from '@/api/generated/zod.gen';
import { RefusedFieldsError } from '@/api/refused-fields-error';
import type { DeepReadonly } from '@/lib/deep-readonly';

/**
 * Whether the API would check these credentials at all. A username or password outside what it accepts (a password
 * shorter than it allows, say) can match no account, so a caller can say so without asking.
 */
export const couldBeCredentials = (username: string, password: string): boolean =>
	zCreateTokenBody.safeParse({ username, password }).success;

/** A request body's schema, as far as a check needs it: something that parses a body and says what it found wrong. */
interface BodySchema {
	readonly safeParse: (body: unknown) => { readonly error?: z.ZodError };
}

/**
 * A check of a request body against `schema` before it is sent: it throws a RefusedFieldsError when the API would
 * refuse the body, saying `needed[field]` against each field at fault.
 */
const checkAgainst =
	<Field extends string>(schema: BodySchema) =>
	(body: Readonly<Record<Field, string>>, needed: Readonly<Record<Field, string>>): void => {
		const { error } = schema.safeParse(body);
		if (error === undefined) {
			return;
		}
		const { fieldErrors } = z.flattenError(error);
		const said = Object.entries<string>(needed).filter((entry: readonly [string, string]) =>
			Object.hasOwn(fieldErrors, entry[0]),
		);
		throw new RefusedFieldsError(
			Object.fromEntries(said.map(([field, message]: readonly [string, string]) => [field, [message]])),
		);
	};

/** A field of a new account. */
export type AccountField = 'displayName' | 'username' | 'password';

/** Throws a RefusedFieldsError when the API would refuse to register an account, saying what each field at fault needs. */
export const checkRegistrable = checkAgainst<AccountField>(zRegisterBody);

/** A field of a new channel. */
export type ChannelField = 'handle' | 'title';

/** Throws a RefusedFieldsError when the API would refuse to create a channel, saying what each field at fault needs. */
export const checkChannel = checkAgainst<ChannelField>(zCreateChannelBody);

/** A field of the viewer's own profile that a check speaks to: the others are held to the API's limits as typed. */
export type ProfileField = 'displayName';

/**
 * Throws a RefusedFieldsError when the API would refuse a change to the profile's display name, saying what it needs:
 * the other fields are held to the API's limits as typed.
 */
export const checkProfile = checkAgainst<ProfileField>(zUpdateOwnProfileBody.pick({ displayName: true }));

/**
 * Throws a RefusedFieldsError saying `needed` against the country when a change would empty a `saved` one: the API
 * can't clear a country, so it would come back.
 */
export const checkCountryKept = (country: string, saved: string | undefined, needed: string): void => {
	if (country === '' && saved !== undefined) {
		throw new RefusedFieldsError({ country: [needed] });
	}
};

/** A field of a new comment or reply. */
export type CommentField = 'text';

/** Throws a RefusedFieldsError when the API would refuse to post a comment or reply, saying what its text needs. */
export const checkComment = checkAgainst<CommentField>(zCreateCommentBody);

/** A field of a playlist, as it is made or changed. */
export type PlaylistField = 'title' | 'visibility';

/** Throws a RefusedFieldsError when the API would refuse a playlist's details, saying what each field at fault needs. */
export const checkPlaylist = checkAgainst<PlaylistField>(zCreatePlaylistBody);

/** A field of a new video that the viewer types. */
export type VideoField = 'title';

/**
 * Throws a RefusedFieldsError when the API would refuse a new video's title, saying what it needs: the rest of the body
 * comes from the file, not the viewer.
 */
export const checkNewVideo = checkAgainst<VideoField>(zCreateVideoBody.pick({ title: true }));

/** Throws a RefusedFieldsError when the API would refuse an edited video's title, saying what it needs. */
export const checkVideoDetails = checkAgainst<VideoField>(zUpdateVideoBody.pick({ title: true }));

/** A field of a new caption track that the viewer types. */
export type CaptionField = 'language' | 'label';

/**
 * Throws a RefusedFieldsError when the API would refuse a new caption track's language or name, saying what each field
 * at fault needs: its file is checked as it is sent.
 */
export const checkCaption = checkAgainst<CaptionField>(zCreateCaptionBody.pick({ language: true, label: true }));

/** A field of a channel's details that a check speaks to: `linkTitle` and `linkUrl` stand for each link's. */
export type ChannelDetailsField = 'title' | 'description' | 'keywords' | 'linkTitle' | 'linkUrl';

/** A channel's details, as the settings page sends them (the `updateChannel` request body). */
export interface ChannelDetails {
	title: string;
	description: string;
	keywords: string[];
	links: { title: string; url: string }[];
}

/**
 * The field a problem at `path` in a channel's details is said against, named as the API names it (`links.2.url` for
 * the third link's address), and which need it takes; none for a path no field shows.
 */
const channelFieldAt = (path: readonly PropertyKey[]): readonly [string, ChannelDetailsField] | undefined => {
	const [top, index, part] = path;
	if (top === 'links' && typeof index === 'number') {
		return part === 'url' ? [`links.${String(index)}.url`, 'linkUrl'] : [`links.${String(index)}.title`, 'linkTitle'];
	}
	return top === 'title' || top === 'description' || top === 'keywords' ? [top, top] : undefined;
};

/**
 * Throws a RefusedFieldsError when the API would refuse a channel's details, saying what each field at fault needs: a
 * link's name or address against that link's field.
 */
export const checkChannelDetails = (
	details: DeepReadonly<ChannelDetails>,
	needed: Readonly<Record<ChannelDetailsField, string>>,
): void => {
	const issues = zUpdateChannelBody.safeParse(details).error?.issues ?? [];
	const said = issues
		.map((issue: Readonly<{ path: readonly PropertyKey[] }>) => channelFieldAt(issue.path))
		.filter((at) => at !== undefined);
	if (said.length > 0) {
		throw new RefusedFieldsError(Object.fromEntries(said.map(([field, need]) => [field, [needed[need]]])));
	}
};
