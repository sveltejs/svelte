// The non-delegated events that the bindings listen to. They are used by the runtime to register the
// listeners, and by the compiler to know which event attributes have to run after a binding.
// These are separate exports so that unused ones can be tree-shaken

export const CURRENT_TIME_EVENTS = ['timeupdate'];
export const DURATION_EVENTS = ['durationchange', 'emptied'];
export const FOCUSED_EVENTS = ['focus', 'blur'];
export const SCROLL_EVENTS = ['scroll'];
export const PAUSED_EVENTS = ['play', 'pause', 'canplay', 'emptied'];
export const BUFFERED_EVENTS = ['loadedmetadata', 'progress', 'timeupdate', 'seeking', 'emptied'];
export const SEEKABLE_EVENTS = ['loadedmetadata', 'durationchange', 'emptied'];
export const PLAYED_EVENTS = ['timeupdate', 'emptied'];
export const VOLUME_EVENTS = ['volumechange'];
export const MUTED_EVENTS = ['volumechange'];
export const PLAYBACK_RATE_EVENTS = ['ratechange'];
export const SEEKING_EVENTS = ['seeking', 'seeked', 'emptied'];
export const ENDED_EVENTS = ['timeupdate', 'ended'];
export const READY_STATE_EVENTS = [
	'loadedmetadata',
	'loadeddata',
	'canplay',
	'canplaythrough',
	'playing',
	'waiting',
	'emptied'
];
export const VIDEO_SIZE_EVENTS = ['resize', 'emptied'];
