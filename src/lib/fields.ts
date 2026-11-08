/** How a text field's input behaves: what it is called, what it takes, and how browsers should fill it in. */
export interface FieldInput {
	readonly name: string;
	/** Text on one line, a password, or a web address. */
	readonly type?: 'text' | 'password' | 'url';
	readonly autocomplete: string;
	readonly minlength?: number;
	readonly maxlength?: number;
	/** A pattern the whole value must match, as the API's own. */
	readonly pattern?: string;
	/** A value typed exactly, such as a username: no capitalising, no spellchecking. */
	readonly plain?: boolean;
	/** For text of more than one line, such as a comment or a description: how many lines the field shows. */
	readonly lines?: number;
	/** A field that may be left empty; any other is required. */
	readonly optional?: boolean;
}

/** A description of something, as profiles, channels and playlists take one: optional, and of more than one line. */
const DESCRIPTION = {
	name: 'description',
	autocomplete: 'off',
	maxlength: 5000,
	lines: 4,
	optional: true,
} as const satisfies FieldInput;

/** A title of up to 100 characters, as channels and videos take one. */
const TITLE = { name: 'title', autocomplete: 'off', maxlength: 100 } as const satisfies FieldInput;

/** An account's fields, with the API's limits on each (the `register` and `createToken` request bodies). */
export const ACCOUNT_FIELDS = {
	displayName: { name: 'displayName', autocomplete: 'name', maxlength: 100 },
	username: { name: 'username', autocomplete: 'username', maxlength: 150, plain: true },
	currentPassword: { name: 'password', type: 'password', autocomplete: 'current-password', maxlength: 256 },
	newPassword: { name: 'password', type: 'password', autocomplete: 'new-password', minlength: 12, maxlength: 256 },
} as const satisfies Record<string, FieldInput>;

/** A profile's own fields, with the API's limits on each (the `updateOwnProfile` request body). */
export const PROFILE_FIELDS = {
	description: DESCRIPTION,
	country: {
		name: 'country',
		autocomplete: 'country',
		minlength: 2,
		maxlength: 2,
		pattern: '[A-Za-z]{2}',
		plain: true,
		optional: true,
	},
} as const satisfies Record<string, FieldInput>;

/** Viewer preferences' text fields, with the API's limits on each (the `replacePreferences` request body). */
export const PREFERENCE_FIELDS = {
	language: { name: 'language', autocomplete: 'language', minlength: 2, maxlength: 35, plain: true },
	region: { ...PROFILE_FIELDS.country, name: 'region' },
} as const satisfies Record<string, FieldInput>;

/** A channel's fields, with the API's limits on each (the `createChannel` and `updateChannel` request bodies). */
export const CHANNEL_FIELDS = {
	// The API's handle pattern, with the `@` optional to type: asHandle adds it.
	handle: {
		name: 'handle',
		autocomplete: 'off',
		maxlength: 31,
		pattern: String.raw`@?[A-Za-z0-9._\-]{3,30}`,
		plain: true,
	},
	title: TITLE,
	description: DESCRIPTION,
	keywords: { name: 'keywords', autocomplete: 'off', optional: true },
	linkTitle: { name: 'link-title', autocomplete: 'off', maxlength: 100 },
	linkUrl: { name: 'link-url', type: 'url', autocomplete: 'url' },
} as const satisfies Record<string, FieldInput>;

/** What each field of a channel's details needs when the API would refuse it outright. */
export const CHANNEL_NEEDS = {
	title: 'Enter a name.',
	description: 'Keep the description to 5000 characters.',
	keywords: 'Use at most 20 keywords, each of at most 50 characters.',
	linkTitle: 'Name the link.',
	linkUrl: 'Enter the whole address, such as https://example.com.',
} as const;

/** A playlist's fields, with the API's limits on each (the `createPlaylist` and `updatePlaylist` request bodies). */
export const PLAYLIST_FIELDS = {
	title: { name: 'title', autocomplete: 'off', maxlength: 150 },
	description: DESCRIPTION,
} as const satisfies Record<string, FieldInput>;

/** A comment's or a reply's text, with the API's limits (the `createComment` and `createReply` request bodies). */
export const COMMENT_FIELDS = {
	text: { name: 'text', autocomplete: 'off', minlength: 1, maxlength: 10_000, lines: 3 },
} as const satisfies Record<string, FieldInput>;

/** A report's fields, with the API's limits (the `reportComment` request body). */
export const REPORT_FIELDS = {
	detail: { name: 'detail', autocomplete: 'off', maxlength: 1000, lines: 2, optional: true },
} as const satisfies Record<string, FieldInput>;

/** A video's fields, with the API's limits on each (the `createVideo` and `updateVideo` request bodies). */
export const VIDEO_FIELDS = {
	title: TITLE,
	description: DESCRIPTION,
	tags: { name: 'tags', autocomplete: 'off', optional: true },
} as const satisfies Record<string, FieldInput>;

/** A caption track's fields, with the API's limits on each (the `createCaption` request body). */
export const CAPTION_FIELDS = {
	// A BCP 47 tag, such as en or pt-BR: a language, then any subtags.
	language: { ...PREFERENCE_FIELDS.language, autocomplete: 'off', pattern: '[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*' },
	label: { name: 'label', autocomplete: 'off', maxlength: 100, optional: true },
} as const satisfies Record<string, FieldInput>;

/** What each typed field of a new caption track needs when the API would refuse it outright. */
export const CAPTION_NEEDS = {
	language: 'Enter its language tag, such as en or pt-BR.',
	label: 'Keep the name to 100 characters.',
} as const;

/** What each field of a playlist needs when the API would refuse it outright: in practice a title of only spaces. */
export const PLAYLIST_NEEDS = { title: 'Enter a title.', visibility: 'Choose who can see it.' } as const;
