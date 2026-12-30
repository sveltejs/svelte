import 'svelte/internal/init-operations';
import 'svelte/internal/disclose-version';
import * as $ from 'svelte/internal/client';

var root = $.from_html(`<p> </p>`);

export default function Class_private_state_rebound_this($$anchor, $$props) {
	$.push($$props, true);

	class Counter {
		#count = $.state(0);
		#doubled = $.derived(() => $.get(this.#count) * 2);

		get() {
			return $.get(this.#count);
		}

		getArrow() {
			const f = () => $.get(this.#count);

			return f;
		}

		getNested() {
			function f() {
				return this.#count;
			}

			return f;
		}

		setNested() {
			function f() {
				this.#count = 5;
			}

			return f;
		}

		updateNested() {
			const f = function () {
				return ++this.#count;
			};

			return f;
		}

		getObj() {
			const o = {
				m() {
					return this.#count;
				}
			};

			return o;
		}

		getDerived() {
			function f() {
				return this.#doubled;
			}

			return f;
		}

		bump(other) {
			$.update(other.#count);
		}
	}

	let counter = new Counter();
	var p = root();
	var text = $.only_child(p, true);

	$.template_effect(($0) => $.set_text(text, $0), [() => counter.get()]);
	$.append($$anchor, p);
	$.pop();
}