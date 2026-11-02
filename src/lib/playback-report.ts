import { ApiError } from '@/api/api-error';
import type { PlaybackApi } from '@/api/domains/playback-api.gen';
import { clientId } from '@/lib/client-id';

/** The calls a report makes to the playback API. */
export type SessionCalls = Pick<PlaybackApi, 'createSession' | 'endSession' | 'recordHeartbeat'>;

type Session = Awaited<ReturnType<PlaybackApi['createSession']>>;

/** How often to report progress when the API does not say. */
const DEFAULT_INTERVAL_SECONDS = 10;
const MILLISECONDS_PER_SECOND = 1000;
/** The fastest playback rate a heartbeat may carry: browsers allow faster than the API accepts. */
const MAX_PLAYBACK_RATE = 4;
const HTTP_NOT_FOUND = 404;

/**
 * Reports one video's viewing to the playback API. A session opens when the video first plays, so a visit where play is
 * never pressed counts for nothing. While it plays, heartbeats carry the position at the interval the API asks for, and
 * a pause sends one at once. Stopping the report ends the session. A tab that closes without stopping leaves its
 * session to the server's sweep.
 *
 * Reporting is best effort: a call that fails is dropped, and never reaches the player.
 */
export class PlaybackReport {
	readonly #video: HTMLVideoElement;

	readonly #calls: SessionCalls;

	readonly #videoId: string;

	readonly #listening = new AbortController();

	#session: Promise<Session | undefined> | undefined;

	#ticker: ReturnType<typeof setInterval> | undefined;

	#playing = false;

	#buffering = false;

	public constructor(video: HTMLVideoElement, calls: SessionCalls, videoId: string) {
		this.#video = video;
		this.#calls = calls;
		this.#videoId = videoId;
		const { signal } = this.#listening;
		video.addEventListener(
			'playing',
			() => {
				this.#onPlaying();
			},
			{ signal },
		);
		video.addEventListener(
			'waiting',
			() => {
				this.#buffering = true;
			},
			{ signal },
		);
		video.addEventListener(
			'pause',
			() => {
				this.#onPause();
			},
			{ signal },
		);
	}

	/** Stops reporting, and ends the session if one was opened. */
	public stop(): void {
		this.#listening.abort();
		clearInterval(this.#ticker);
		void this.#end();
	}

	#onPlaying(): void {
		this.#playing = true;
		this.#buffering = false;
		this.#session ??= this.#open();
		void this.#beatWhilePlaying();
	}

	#onPause(): void {
		this.#playing = false;
		clearInterval(this.#ticker);
		this.#ticker = undefined;
		void this.#beat(true);
	}

	async #open(): Promise<Session | undefined> {
		try {
			return await this.#calls.createSession({
				videoId: this.#videoId,
				clientId: clientId(),
				device: 'web',
				startPositionSeconds: this.#video.currentTime,
			});
		} catch {
			// Without a session, this viewing goes unreported.
			return undefined;
		}
	}

	/** Starts the heartbeat, once the session says how often, unless it is already beating or the video has stopped. */
	async #beatWhilePlaying(): Promise<void> {
		const session = await this.#session;
		if (session === undefined || !this.#playing || this.#ticker !== undefined || this.#listening.signal.aborted) {
			return;
		}
		const seconds = session.heartbeatIntervalSeconds ?? DEFAULT_INTERVAL_SECONDS;
		this.#ticker = setInterval(() => {
			void this.#beat(false);
		}, seconds * MILLISECONDS_PER_SECOND);
	}

	/** Calls the API about the open session, once it has opened; without one, there is nothing to report. */
	async #inSession(call: (sessionId: string) => Promise<unknown>): Promise<void> {
		const session = await this.#session;
		if (session !== undefined) {
			await call(session.id);
		}
	}

	async #beat(paused: boolean): Promise<void> {
		try {
			await this.#inSession(async (sessionId) =>
				this.#calls.recordHeartbeat(sessionId, {
					positionSeconds: this.#video.currentTime,
					playbackRate: Math.min(this.#video.playbackRate, MAX_PLAYBACK_RATE),
					paused,
					buffering: this.#buffering,
				}),
			);
		} catch (error) {
			// The server's sweep closed the session, as after the computer slept: the viewing goes on in a new one.
			if (error instanceof ApiError && error.status === HTTP_NOT_FOUND) {
				this.#session = this.#open();
			}
		}
	}

	async #end(): Promise<void> {
		try {
			await this.#inSession(async (sessionId) => this.#calls.endSession(sessionId));
		} catch {
			// The server's sweep closes a session that is never ended.
		}
	}
}
