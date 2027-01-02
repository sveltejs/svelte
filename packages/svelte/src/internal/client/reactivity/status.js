/** @import { Derived, Signal } from '#client' */
import { CONNECTED, DIRTY, MAYBE_DIRTY } from '#client/constants';

const STATUS_MASK = ~(DIRTY | MAYBE_DIRTY);

/**
 * Callers that mark a reaction clean must ensure the batch cannot reuse
 * the earlier mark (see `Batch.last_marked`).
 * @param {Signal} signal
 * @param {number} status `DIRTY`, `MAYBE_DIRTY`, or `0` (clean)
 */
export function set_signal_status(signal, status) {
	signal.f = (signal.f & STATUS_MASK) | status;
}

/**
 * Set a derived's status to clean or MAYBE_DIRTY based on its connection state.
 * @param {Derived} derived
 */
export function update_derived_status(derived) {
	// Only mark as MAYBE_DIRTY if disconnected and has dependencies.
	if ((derived.f & CONNECTED) !== 0 || derived.edges === null) {
		set_signal_status(derived, 0);
	} else {
		set_signal_status(derived, MAYBE_DIRTY);
	}
}
