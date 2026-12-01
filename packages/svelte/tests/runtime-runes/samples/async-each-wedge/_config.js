import { settled, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],
	async test({ assert, target }) {
		await tick();
		const [next, advance] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		/** @param {number} milliseconds */
		async function advance_by(milliseconds) {
			for (let i = 0; i < milliseconds; i++) {
				advance.click();
				await tick();
			}
		}

		// New rows start initializing while retained rows update. Some of the new rows
		// are discarded before their first value arrives, and their batches are merged.
		for (let i = 0; i < 7; i++) {
			next.click();
			await advance_by(33);
		}
		await advance_by(300);
		assert.htmlEqual(
			output.innerHTML,
			`
			<p>7</p>
			<pre>7/7 7/7</pre>
			<pre>8/7 8/7</pre>
			<pre>9/7 9/7</pre>
			<pre>10/7 10/7</pre>
		`
		);
		await settled();

		// Later updates must not be held up by an abandoned runner's pending work.
		next.click();
		await advance_by(300);
		assert.htmlEqual(
			output.innerHTML,
			`
			<p>8</p>
			<pre>8/8 8/8</pre>
			<pre>9/8 9/8</pre>
			<pre>10/8 10/8</pre>
			<pre>11/8 11/8</pre>
			<pre>12/8 12/8</pre>
		`
		);
		await settled();
	}
});
