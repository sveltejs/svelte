import * as $ from 'svelte/internal/server';

export default function Derived_deep_by($$renderer) {
	class Example {
		#value = $.derived(() => {
			const answer = 40;

			return { answer: answer + 2 };
		});

		get value() {
			return this.#value();
		}

		set value($$value) {
			return this.#value($$value);
		}
	}
}
