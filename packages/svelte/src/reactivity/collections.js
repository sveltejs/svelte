/** @import { Source } from '#client' */
import { first_batch } from '../internal/client/reactivity/batch.js';
import { increment_write_version } from '../internal/client/runtime.js';

/**
 * Periodically discard unused sources for missing collection entries, without retaining
 * every key ever read. Existing entries and entries with active readers are kept.
 * @template K, V
 * @param {Map<K, Source<V>>} sources
 * @param {V} missing
 */
export function create_pruner(sources, missing) {
	var prune_at = 16;
	var scheduled = false;

	return () => {
		if (sources.size < prune_at || scheduled) return;
		scheduled = true;

		// A reaction's dependencies are only connected once it finishes running.
		queueMicrotask(() => {
			scheduled = false;

			// Pending batches may still hold views of these sources. Try again when
			// another missing entry is read.
			if (first_batch !== null) return;

			for (var [key, s] of sources) {
				if (s.v === missing && s.reactions === null) {
					sources.delete(key);

					// A disconnected derived can still depend on s. Make it re-evaluate
					// and pick up the replacement source next time it is read.
					s.wv = increment_write_version();
				}
			}

			prune_at = Math.max(16, sources.size * 2);
		});
	};
}
