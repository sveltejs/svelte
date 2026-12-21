import { flushSync } from 'svelte';
import { test } from '../../test';

// Each row's attachment writes the row's own state, so its unkeyed `{#each}` re-runs eagerly and writes its item.
// Writing state must not build the teardown view, which holds a value for every row that mounted before it.
// Count the map writes, which grow with the work, instead of timing it
export default test({
	mode: ['client'],

	test({ assert, target }) {
		const [mount_200, mount_400, clear] = target.querySelectorAll('button');
		const set = Map.prototype.set;

		/** @param {HTMLButtonElement} button */
		function count_map_writes(button) {
			flushSync(() => clear.click());

			let writes = 0;

			Map.prototype.set = function (key, value) {
				writes++;
				return set.call(this, key, value);
			};

			try {
				flushSync(() => button.click());
			} finally {
				Map.prototype.set = set;
			}

			return writes;
		}

		const writes_200 = count_map_writes(mount_200);
		const writes_400 = count_map_writes(mount_400);

		assert.equal(target.querySelectorAll('p').length, 400);

		// linear work doubles with the number of rows, quadratic work quadruples
		assert.ok(
			writes_400 < writes_200 * 2.5,
			`mounting 400 rows took ${writes_400} map writes, 200 rows took ${writes_200}`
		);
	}
});
