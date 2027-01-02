import { flushSync } from 'svelte';
import { test } from '../../test';

/** @type {{ request: typeof requestAnimationFrame; cancel: typeof cancelAnimationFrame } | undefined} */
let original;
/** @type {Map<number, FrameRequestCallback>} */
const frames = new Map();
let id = 0;

function frame() {
	const callbacks = [...frames.values()];
	frames.clear();
	for (const callback of callbacks) callback(0);
	flushSync();
}

export default test({
	before_test() {
		original ??= {
			request: globalThis.requestAnimationFrame,
			cancel: globalThis.cancelAnimationFrame
		};
		globalThis.requestAnimationFrame = (callback) => {
			frames.set(++id, callback);
			return id;
		};
		globalThis.cancelAnimationFrame = (id) => frames.delete(id);
	},
	after_test() {
		if (original) {
			globalThis.requestAnimationFrame = original.request;
			globalThis.cancelAnimationFrame = original.cancel;
			original = undefined;
		}
		frames.clear();
	},
	test({ assert, target, raf }) {
		const [button] = target.querySelectorAll('button');
		const [video, deferred_video] = target.querySelectorAll('video');
		const [output, duration_output] = target.querySelectorAll('output');
		const state = () => JSON.parse(output.textContent ?? 'null');
		let end = 2;
		const ranges = { length: 1, start: () => 0, end: () => end };
		let deferred_duration = 10;
		Object.defineProperty(deferred_video, 'duration', { get: () => deferred_duration });

		// No media resource or actual playback is needed to test the browser callbacks.
		for (const [key, value] of Object.entries({
			buffered: ranges,
			seekable: ranges,
			played: ranges,
			seeking: true,
			ended: true,
			readyState: 4,
			paused: false,
			duration: 10,
			videoWidth: 640,
			videoHeight: 480
		})) {
			Object.defineProperty(video, key, { configurable: true, value });
		}
		video.volume = 0.5;
		video.muted = true;
		video.playbackRate = 1.5;
		video.currentTime = 1;

		function events() {
			for (const name of [
				'loadedmetadata',
				'timeupdate',
				'seeking',
				'ended',
				'canplay',
				'ratechange',
				'volumechange',
				'durationchange',
				'resize'
			]) {
				video.dispatchEvent(new Event(name));
			}
			deferred_video.dispatchEvent(new Event('durationchange'));
			flushSync();
		}

		events();
		assert.equal(duration_output.textContent, '10');
		assert.deepEqual(state(), {
			currentTime: 1,
			buffered: [{ start: 0, end: 2 }],
			seekable: [{ start: 0, end: 2 }],
			played: [{ start: 0, end: 2 }],
			seeking: true,
			ended: true,
			readyState: 4,
			playbackRate: 1.5,
			paused: false,
			volume: 0.5,
			muted: true,
			duration: 10,
			videoWidth: 640,
			videoHeight: 480
		});

		video.currentTime = 2;
		frame();
		assert.equal(state().currentTime, 2);

		flushSync(() => button.click());
		assert.equal(video.isConnected, true);
		end = 4;
		deferred_duration = 20;
		video.currentTime = 3;
		events();
		frame();
		assert.equal(output.textContent, 'null');
		assert.equal(duration_output.textContent, '10');
		assert.equal(frames.size, 1); // Polling must survive a reversed outro.

		flushSync(() => button.click());
		assert.equal(target.querySelector('video'), video);
		assert.equal(target.querySelectorAll('video')[1], deferred_video);
		video.currentTime = 4;
		events();
		assert.equal(duration_output.textContent, '20');
		assert.deepEqual(state().buffered, [{ start: 0, end: 4 }]);
		assert.equal(state().currentTime, 4);

		flushSync(() => button.click());
		raf.tick(100);
		assert.equal(video.isConnected, false);
		assert.equal(frames.size, 0);
		deferred_duration = 30;
		deferred_video.dispatchEvent(new Event('durationchange'));
		flushSync();
		assert.equal(duration_output.textContent, '20');
	}
});
