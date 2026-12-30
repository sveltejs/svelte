import { tick } from 'svelte';
import { test } from '../../test';

// An each block first runs inside a branch that is created offscreen. Its items are in place when the
// batch commits, so they must not be measured (while detached) and then animated into their positions.
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [show] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		const proto = /** @type {any} */ (target.ownerDocument.defaultView).Element.prototype;
		const original = proto.getBoundingClientRect;

		proto.getBoundingClientRect = function () {
			if (!this.isConnected) return { left: 0, right: 0, top: 0, bottom: 0 };

			const top = [...this.parentNode.children].indexOf(this) * 30 + 10;
			return { left: 0, right: 100, top, bottom: top + 20 };
		};

		try {
			show.click();
			await tick();
			await tick();

			assert.htmlEqual(output.innerHTML, '<div>1</div><div>2</div>');
			assert.deepEqual(logs, []);
		} finally {
			proto.getBoundingClientRect = original;
		}
	}
});
