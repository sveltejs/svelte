import 'svelte/internal/init-operations';
import 'svelte/internal/disclose-version';
import * as $ from 'svelte/internal/client';

export default function Derived_deep_by($$anchor) {
	class Example {
		#value = $.derived((($$fn) => () => $.proxy($$fn()))(() => {
			const answer = 40;

			return { answer: answer + 2 };
		}));

		get value() {
			return $.get(this.#value);
		}

		set value(value) {
			$.set(this.#value, $.proxy(value));
		}
	}
}