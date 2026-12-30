/**
 * Head script that captures `load`/`error` events that fire before hydration. Replaces the
 * inline `onload="this.__e=event"` attributes when `csp` is set on `render()`.
 *
 * Only events that an element is marked for (see `event_capture`) are captured. `replay_events`
 * removes the markers, so events that fire after hydration are ignored. The listeners themselves
 * stay, because other roots or lazy-loaded elements may still be waiting to hydrate.
 *
 * If you change the script, update the hash below.
 */
export const EVENT_CAPTURE_SCRIPT =
	'{const r=(e)=>{const t=e.target;if(t.hasAttribute?.("data-svelte-on"+e.type))t.__e=e};document.addEventListener("load",r,true);document.addEventListener("error",r,true)}';

/** sha256 of {@link EVENT_CAPTURE_SCRIPT} */
export const EVENT_CAPTURE_SCRIPT_SHA256 = 'sha256-xiQm75v/jukDBNXG4flU3MFgHUW3QZGB6rowQJfPZfY=';
