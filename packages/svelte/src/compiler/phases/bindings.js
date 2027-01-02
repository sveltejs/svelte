import {
	BUFFERED_EVENTS,
	CURRENT_TIME_EVENTS,
	DURATION_EVENTS,
	ENDED_EVENTS,
	FOCUSED_EVENTS,
	MUTED_EVENTS,
	PAUSED_EVENTS,
	PLAYBACK_RATE_EVENTS,
	PLAYED_EVENTS,
	READY_STATE_EVENTS,
	SCROLL_EVENTS,
	SEEKABLE_EVENTS,
	SEEKING_EVENTS,
	VIDEO_SIZE_EVENTS,
	VOLUME_EVENTS
} from '../../binding-events.js';

/**
 * @typedef BindingProperty
 * @property {string} [event] This is set if the binding corresponds to the property name on the dom element it's bound to
 * 							  and there's an event that notifies of a change to that property
 * @property {string[]} [listens_to] The non-delegated events the runtime binding listens to, if there's no single corresponding `event`
 * @property {boolean} [bidirectional] Set this to `true` if updates are written to the dom property
 * @property {boolean} [omit_in_ssr] Set this to true if the binding should not be included in SSR
 * @property {string[]} [valid_elements] If this is set, the binding is only valid on the given elements
 * @property {string[]} [invalid_elements] If this is set, the binding is invalid on the given elements
 */

/**
 * @type {Record<string, BindingProperty>}
 */
export const binding_properties = {
	// media
	currentTime: {
		valid_elements: ['audio', 'video'],
		listens_to: CURRENT_TIME_EVENTS,
		omit_in_ssr: true,
		bidirectional: true
	},
	duration: {
		valid_elements: ['audio', 'video'],
		listens_to: DURATION_EVENTS,
		omit_in_ssr: true
	},
	focused: {
		listens_to: FOCUSED_EVENTS,
		omit_in_ssr: true // no corresponding HTML attribute
	},
	paused: {
		valid_elements: ['audio', 'video'],
		listens_to: PAUSED_EVENTS,
		omit_in_ssr: true,
		bidirectional: true
	},
	buffered: {
		valid_elements: ['audio', 'video'],
		listens_to: BUFFERED_EVENTS,
		omit_in_ssr: true
	},
	seekable: {
		valid_elements: ['audio', 'video'],
		listens_to: SEEKABLE_EVENTS,
		omit_in_ssr: true
	},
	played: {
		valid_elements: ['audio', 'video'],
		listens_to: PLAYED_EVENTS,
		omit_in_ssr: true
	},
	volume: {
		valid_elements: ['audio', 'video'],
		listens_to: VOLUME_EVENTS,
		omit_in_ssr: true,
		bidirectional: true
	},
	muted: {
		valid_elements: ['audio', 'video'],
		listens_to: MUTED_EVENTS,
		omit_in_ssr: true,
		bidirectional: true
	},
	playbackRate: {
		valid_elements: ['audio', 'video'],
		listens_to: PLAYBACK_RATE_EVENTS,
		omit_in_ssr: true,
		bidirectional: true
	},
	seeking: {
		valid_elements: ['audio', 'video'],
		listens_to: SEEKING_EVENTS,
		omit_in_ssr: true
	},
	ended: {
		valid_elements: ['audio', 'video'],
		listens_to: ENDED_EVENTS,
		omit_in_ssr: true
	},
	readyState: {
		valid_elements: ['audio', 'video'],
		listens_to: READY_STATE_EVENTS,
		omit_in_ssr: true
	},
	// video
	videoHeight: {
		valid_elements: ['video'],
		listens_to: VIDEO_SIZE_EVENTS,
		omit_in_ssr: true
	},
	videoWidth: {
		valid_elements: ['video'],
		listens_to: VIDEO_SIZE_EVENTS,
		omit_in_ssr: true
	},
	// img
	naturalWidth: {
		valid_elements: ['img'],
		event: 'load',
		omit_in_ssr: true
	},
	naturalHeight: {
		valid_elements: ['img'],
		event: 'load',
		omit_in_ssr: true
	},
	// document
	activeElement: {
		valid_elements: ['svelte:document'],
		omit_in_ssr: true
	},
	fullscreenElement: {
		valid_elements: ['svelte:document'],
		event: 'fullscreenchange',
		omit_in_ssr: true
	},
	pointerLockElement: {
		valid_elements: ['svelte:document'],
		event: 'pointerlockchange',
		omit_in_ssr: true
	},
	visibilityState: {
		valid_elements: ['svelte:document'],
		event: 'visibilitychange',
		omit_in_ssr: true
	},
	// window
	innerWidth: {
		valid_elements: ['svelte:window'],
		omit_in_ssr: true
	},
	innerHeight: {
		valid_elements: ['svelte:window'],
		omit_in_ssr: true
	},
	outerWidth: {
		valid_elements: ['svelte:window'],
		omit_in_ssr: true
	},
	outerHeight: {
		valid_elements: ['svelte:window'],
		omit_in_ssr: true
	},
	scrollX: {
		valid_elements: ['svelte:window'],
		omit_in_ssr: true,
		bidirectional: true
	},
	scrollY: {
		valid_elements: ['svelte:window'],
		omit_in_ssr: true,
		bidirectional: true
	},
	online: {
		valid_elements: ['svelte:window'],
		omit_in_ssr: true
	},
	devicePixelRatio: {
		valid_elements: ['svelte:window'],
		event: 'resize',
		omit_in_ssr: true
	},
	// scrolling
	scrollTop: {
		invalid_elements: ['svelte:window', 'svelte:document', 'svelte:body'],
		listens_to: SCROLL_EVENTS,
		omit_in_ssr: true,
		bidirectional: true
	},
	scrollLeft: {
		invalid_elements: ['svelte:window', 'svelte:document', 'svelte:body'],
		listens_to: SCROLL_EVENTS,
		omit_in_ssr: true,
		bidirectional: true
	},
	// dimensions
	clientWidth: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	clientHeight: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	offsetWidth: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	offsetHeight: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	contentRect: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	contentBoxSize: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	borderBoxSize: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	devicePixelContentBoxSize: {
		omit_in_ssr: true,
		invalid_elements: ['svelte:window', 'svelte:document']
	},
	// checkbox/radio
	indeterminate: {
		event: 'change',
		bidirectional: true,
		valid_elements: ['input'],
		omit_in_ssr: true // no corresponding attribute
	},
	checked: {
		valid_elements: ['input'],
		bidirectional: true
	},
	group: {
		valid_elements: ['input'],
		bidirectional: true
	},
	// various
	this: {
		omit_in_ssr: true
	},
	innerText: {
		invalid_elements: ['svelte:window', 'svelte:document'],
		bidirectional: true
	},
	innerHTML: {
		invalid_elements: ['svelte:window', 'svelte:document'],
		bidirectional: true
	},
	textContent: {
		invalid_elements: ['svelte:window', 'svelte:document'],
		bidirectional: true
	},
	open: {
		event: 'toggle',
		bidirectional: true,
		valid_elements: ['details']
	},
	value: {
		valid_elements: ['input', 'textarea', 'select'],
		bidirectional: true
	},
	files: {
		valid_elements: ['input'],
		omit_in_ssr: true,
		bidirectional: true
	}
};

/**
 * Whether the runtime implementation of the binding listens to the given event on the element
 * @param {string} name
 * @param {string} event_name
 */
export function binding_listens_to(name, event_name) {
	const property = binding_properties[name];
	return property?.event === event_name || !!property?.listens_to?.includes(event_name);
}
