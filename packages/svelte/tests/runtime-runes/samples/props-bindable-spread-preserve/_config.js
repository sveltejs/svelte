import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const [inc, relabel, add, hover, set_count, undef_count, omit_count, set_label, omit_label] =
			target.querySelectorAll('button');

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="false">
					<span class="ref">DIV</span>
					<span class="count">none</span>
					<span class="label">default</span>
					<span class="options">empty</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		flushSync(() => {
			inc.click();
			relabel.click();
			add.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="false">
					<span class="ref">DIV</span>
					<span class="count">1</span>
					<span class="label">custom</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		flushSync(() => {
			hover.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="true">
					<span class="ref">DIV</span>
					<span class="count">1</span>
					<span class="label">custom</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		// Explicitly adding count in the spread (even as undefined or a new value) updates it
		flushSync(() => {
			set_count.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="true">
					<span class="ref">DIV</span>
					<span class="count">10</span>
					<span class="label">custom</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		flushSync(() => {
			undef_count.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="true">
					<span class="ref">DIV</span>
					<span class="count">none</span>
					<span class="label">custom</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		// Local write while spread has `{ count: undefined }`, followed by unrelated spread update
		flushSync(() => {
			inc.click();
		});

		flushSync(() => {
			hover.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="false">
					<span class="ref">DIV</span>
					<span class="count">1</span>
					<span class="label">custom</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		// Removing count key from spread resets local override back to default/undefined
		flushSync(() => {
			omit_count.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="false">
					<span class="ref">DIV</span>
					<span class="count">none</span>
					<span class="label">custom</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		// Setting label from parent and then omitting it restores the prop's fallback ('default')
		flushSync(() => {
			set_label.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="false">
					<span class="ref">DIV</span>
					<span class="count">none</span>
					<span class="label">from-parent</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);

		flushSync(() => {
			omit_label.click();
		});

		assert.htmlEqual(
			output.innerHTML,
			`
				<div data-hovered="false">
					<span class="ref">DIV</span>
					<span class="count">none</span>
					<span class="label">default</span>
					<span class="options">opt1</span>
				</div>
				<button>inc</button>
				<button>relabel</button>
				<button>add</button>
			`
		);
	}
});
