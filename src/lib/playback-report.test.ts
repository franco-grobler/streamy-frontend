import { describe, expect, it, type Mock, onTestFinished, vi } from 'vitest';

import { ApiError } from '@/api/api-error';
import { HTTP_NOT_FOUND, HTTP_UNAVAILABLE } from '@/api/testing/http';
import { clientId } from '@/lib/client-id';
import { PlaybackReport, type SessionCalls } from '@/lib/playback-report';

const VIDEO_ID = '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6';
const INTERVAL_MS = 5000;
const DEFAULT_INTERVAL_MS = 10_000;
const LONG_WAIT_MS = 60_000;

type Session = Awaited<ReturnType<SessionCalls['createSession']>>;

type Heartbeat = Parameters<SessionCalls['recordHeartbeat']>[1];

/** A session that leaves the heartbeat interval to the client. */
const UNTIMED_SESSION: Session = {
	id: 'c0ffee00-1b2c-4d3e-8f40-516273849a0b',
	videoId: VIDEO_ID,
	startedAt: '2026-11-02T07:00:00Z',
};

const SESSION: Session = { ...UNTIMED_SESSION, heartbeatIntervalSeconds: 5 };

interface Setup {
	readonly video: HTMLVideoElement;
	readonly report: PlaybackReport;
	readonly createSession: Mock<SessionCalls['createSession']>;
	readonly recordHeartbeat: Mock<SessionCalls['recordHeartbeat']>;
	readonly endSession: Mock<SessionCalls['endSession']>;
	/** What the last heartbeat reported. */
	readonly lastBeat: () => Heartbeat | undefined;
}

/** A report on a new video element, over fake calls that open `session`, on a fake clock. */
const setUp = (session: Readonly<Session> = SESSION): Setup => {
	vi.useFakeTimers();
	onTestFinished(() => {
		vi.useRealTimers();
	});
	const calls = {
		createSession: vi.fn<SessionCalls['createSession']>().mockResolvedValue(session),
		recordHeartbeat: vi.fn<SessionCalls['recordHeartbeat']>().mockResolvedValue({}),
		endSession: vi.fn<SessionCalls['endSession']>().mockResolvedValue(),
	};
	const video = document.createElement('video');
	return {
		video,
		report: new PlaybackReport(video, calls, VIDEO_ID),
		...calls,
		lastBeat: () => calls.recordHeartbeat.mock.lastCall?.[1],
	};
};

const play = (video: HTMLVideoElement): void => {
	video.dispatchEvent(new Event('playing'));
};

const pause = (video: HTMLVideoElement): void => {
	video.dispatchEvent(new Event('pause'));
};

/** Lets the fake clock run `ms`, settling the calls made along the way. */
const wait = async (ms = 0): Promise<void> => {
	await vi.advanceTimersByTimeAsync(ms);
};

describe(PlaybackReport, () => {
	it('opens no session until the video plays', async () => {
		const { createSession } = setUp();
		await wait(LONG_WAIT_MS);
		expect(createSession).not.toHaveBeenCalled();
	});

	it('opens a session when the video first plays, from where it is', async () => {
		const { video, createSession } = setUp();
		video.currentTime = 30;
		play(video);
		await wait();
		expect(createSession).toHaveBeenCalledWith({
			videoId: VIDEO_ID,
			clientId: clientId(),
			device: 'web',
			startPositionSeconds: 30,
		});
	});

	it('opens one session however often the video plays', async () => {
		const { video, createSession } = setUp();
		play(video);
		pause(video);
		play(video);
		await wait();
		expect(createSession).toHaveBeenCalledOnce();
	});
});

describe('playback report heartbeats', () => {
	it('reports the position at the interval the session asks for', async () => {
		const { video, recordHeartbeat } = setUp();
		play(video);
		video.currentTime = 12;
		await wait(INTERVAL_MS);
		expect(recordHeartbeat).toHaveBeenCalledWith(SESSION.id, {
			positionSeconds: 12,
			playbackRate: 1,
			paused: false,
			buffering: false,
		});
		await wait(INTERVAL_MS);
		expect(recordHeartbeat).toHaveBeenCalledTimes(2);
	});

	it('reports at once when paused, then not until the video plays again', async () => {
		const { video, recordHeartbeat, lastBeat } = setUp();
		play(video);
		await wait();
		pause(video);
		await wait(LONG_WAIT_MS);
		expect(recordHeartbeat).toHaveBeenCalledOnce();
		expect(lastBeat()).toMatchObject({ paused: true });
	});

	it('reports every 10 seconds when the session does not say', async () => {
		const { video, recordHeartbeat } = setUp(UNTIMED_SESSION);
		play(video);
		await wait(DEFAULT_INTERVAL_MS - 1);
		expect(recordHeartbeat).not.toHaveBeenCalled();
		await wait(1);
		expect(recordHeartbeat).toHaveBeenCalledOnce();
	});

	it('keeps the playback rate within what the API accepts', async () => {
		const { video, lastBeat } = setUp();
		video.playbackRate = 8;
		play(video);
		await wait(INTERVAL_MS);
		expect(lastBeat()).toMatchObject({ playbackRate: 4 });
	});
});

describe('playback report, as playback varies', () => {
	it('says when the video is buffering, and when it is not', async () => {
		const { video, lastBeat } = setUp();
		play(video);
		video.dispatchEvent(new Event('waiting'));
		await wait(INTERVAL_MS);
		expect(lastBeat()).toMatchObject({ buffering: true });
		play(video);
		await wait(INTERVAL_MS);
		expect(lastBeat()).toMatchObject({ buffering: false });
	});

	it('keeps one heartbeat going when the video plays on after buffering', async () => {
		const { video, recordHeartbeat } = setUp();
		play(video);
		await wait();
		video.dispatchEvent(new Event('waiting'));
		play(video);
		await wait(INTERVAL_MS);
		expect(recordHeartbeat).toHaveBeenCalledOnce();
	});

	it('does not start the heartbeat for a video paused before its session opened', async () => {
		const { video, recordHeartbeat } = setUp();
		play(video);
		pause(video);
		await wait(LONG_WAIT_MS);
		expect(recordHeartbeat).toHaveBeenCalledOnce();
	});
});

describe('playback report, when it stops', () => {
	it('ends the session, and reports nothing after', async () => {
		const { video, report, createSession, recordHeartbeat, endSession } = setUp();
		play(video);
		await wait();
		report.stop();
		await wait();
		expect(endSession).toHaveBeenCalledWith(SESSION.id);

		play(video);
		await wait(LONG_WAIT_MS);
		expect(createSession).toHaveBeenCalledOnce();
		expect(recordHeartbeat).not.toHaveBeenCalled();
	});

	it('ends nothing for a video that never played', async () => {
		const { report, endSession } = setUp();
		report.stop();
		await wait();
		expect(endSession).not.toHaveBeenCalled();
	});

	it('does not start the heartbeat when stopped before the session opened', async () => {
		const { video, report, recordHeartbeat, endSession } = setUp();
		play(video);
		report.stop();
		await wait(LONG_WAIT_MS);
		expect(recordHeartbeat).not.toHaveBeenCalled();
		expect(endSession).toHaveBeenCalledWith(SESSION.id);
	});
});

describe('playback report, when a call fails', () => {
	it('reports nothing for a viewing whose session could not be opened', async () => {
		const { video, report, createSession, recordHeartbeat, endSession } = setUp();
		createSession.mockRejectedValue(new TypeError('Failed to fetch'));
		play(video);
		await wait(INTERVAL_MS);
		pause(video);
		report.stop();
		await wait();
		expect(recordHeartbeat).not.toHaveBeenCalled();
		expect(endSession).not.toHaveBeenCalled();
	});

	it('opens a new session when the server has closed the old one', async () => {
		const { video, createSession, recordHeartbeat } = setUp();
		recordHeartbeat.mockRejectedValueOnce(new ApiError(HTTP_NOT_FOUND, { message: 'No such session.' }));
		play(video);
		await wait(INTERVAL_MS);
		expect(createSession).toHaveBeenCalledTimes(2);
	});

	it('drops any other failed call, and carries on', async () => {
		const { video, report, createSession, recordHeartbeat, endSession } = setUp();
		recordHeartbeat.mockRejectedValueOnce(new ApiError(HTTP_UNAVAILABLE, { message: 'Try again later.' }));
		endSession.mockRejectedValue(new TypeError('Failed to fetch'));
		play(video);
		await wait(INTERVAL_MS * 2);
		report.stop();
		await wait();
		expect(createSession).toHaveBeenCalledOnce();
		expect(recordHeartbeat).toHaveBeenCalledTimes(2);
	});
});
