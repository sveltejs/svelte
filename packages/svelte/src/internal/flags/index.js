/** True if experimental.async=true */
export let async_mode_flag = false;
/** True if we're not certain that we only have Svelte 5 code in the compilation */
export let legacy_mode_flag = false;
/** True if $inspect.trace is used */
export let tracing_mode_flag = false;
/** True if custom renderers are used */
export let custom_renderers_flag = false;
/**
 * Whether `getAbortSignal()` was ever called. Until then `abort_controller` is `null`, no reaction has the
 * `HAS_ABORT_CONTROLLER` flag, and every `ac` (of reactions and of batch records) is `null`/`undefined`, so
 * code that handles abort signals can be skipped. Since this is only set by `get_abort_signal`, bundlers
 * treat it as `false` when that isn't bundled, and remove the abort-signal handling it guards from apps that
 * don't use `getAbortSignal()`. It must be the first operand of those guards so that they can be folded away
 */
export let abort_signals_used = false;

export function enable_async_mode_flag() {
	async_mode_flag = true;
}

/** ONLY USE THIS DURING TESTING */
export function disable_async_mode_flag() {
	async_mode_flag = false;
}

export function enable_legacy_mode_flag() {
	legacy_mode_flag = true;
}

export function enable_tracing_mode_flag() {
	tracing_mode_flag = true;
}

export function enable_custom_renderers_flag() {
	custom_renderers_flag = true;
}

export function mark_abort_signals_used() {
	abort_signals_used = true;
}
