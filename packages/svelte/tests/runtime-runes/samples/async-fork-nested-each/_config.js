import { tick } from 'svelte';
import { test } from '../../test';

// A fork creates an `{#if}` branch, and inside it (on the each block's first run) items that contain async
// expressions. A real batch reveals the branch without the items: they are kept for the fork, rather than
// destroyed and created again (which would load them again). A later real batch that adopts the items loads
// them itself, as the fork's results only exist in the fork
export default test({
	async test({ assert, target, logs }) {
		const [preload, reveal, list, resolve, commit, discard, reset] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const adopt of [false, true]) {
			for (const finish of [commit, discard]) {
				try {
					preload.click();
					await tick();
					resolve.click();
					await tick();
					assert.htmlEqual(output.innerHTML, '');
					assert.deepEqual(logs.splice(0), ['load 1', 'load 2']);

					reveal.click();
					await tick();
					assert.htmlEqual(output.innerHTML, '<span></span>');
					assert.deepEqual(logs.splice(0), []);

					if (adopt) {
						list.click();
						await tick();
						resolve.click();
						await tick();
						assert.htmlEqual(output.innerHTML, '<span><b>1</b><b>2</b></span>');
						assert.deepEqual(logs.splice(0), ['load 1', 'load 2']);
					}

					finish.click();
					await tick();
					assert.htmlEqual(
						output.innerHTML,
						finish === commit || adopt ? '<span><b>1</b><b>2</b></span>' : '<span></span>'
					);
					assert.deepEqual(logs.splice(0), []);

					reset.click();
					await tick();
					assert.htmlEqual(output.innerHTML, '');
				} catch (e) {
					/** @type {Error} */ (e).message =
						`${adopt ? 'adopt' : 'reveal'}/${finish === commit ? 'commit' : 'discard'}: ${/** @type {Error} */ (e).message}`;
					throw e;
				}
			}
		}
	}
});
