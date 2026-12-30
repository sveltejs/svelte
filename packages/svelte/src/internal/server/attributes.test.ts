import { assert, test, vi } from 'vitest';
import { ELEMENT_IS_INPUT } from '../../constants.js';
import { attributes } from './index.js';

for (const name of ['value', 'checked']) {
	for (const explicit of [true, false]) {
		test(`normalizes case-variant default${name} keys in linear work (explicit: ${explicit})`, () => {
			const default_name = 'default' + name;
			const attrs: Record<string, unknown> = {};

			for (let bits = 0; bits < 2 ** default_name.length; bits++) {
				const key = Array.from(default_name, (letter, i) =>
					bits & (1 << i) ? letter.toUpperCase() : letter
				).join('');
				attrs[key] = name === 'value' ? 'default' : true;
			}

			if (explicit) attrs[name] = name === 'value' ? '' : false;

			const to_lower_case = String.prototype.toLowerCase;
			const limit = Object.keys(attrs).length * 4;
			let normalizations = 0;
			// Count work rather than elapsed time, and stop early on a quadratic regression.
			const spy = vi.spyOn(String.prototype, 'toLowerCase').mockImplementation(function (
				this: string
			) {
				if (++normalizations > limit) throw new Error('Repeated full-object scans');
				return to_lower_case.call(this);
			});

			let output;
			try {
				output = attributes(attrs, undefined, undefined, undefined, ELEMENT_IS_INPUT);
				normalizations = 0;
				assert.equal(attributes(attrs, undefined, undefined, undefined, 0, 'input'), output);
			} finally {
				spy.mockRestore();
			}

			assert.equal(
				output,
				name === 'value' ? ` value="${explicit ? '' : 'default'}"` : explicit ? '' : ' checked=""'
			);
		});
	}
}
