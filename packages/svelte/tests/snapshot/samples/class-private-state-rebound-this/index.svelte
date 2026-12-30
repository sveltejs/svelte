<script>
	class Counter {
		#count = $state(0);
		#doubled = $derived(this.#count * 2);

		get() {
			return this.#count;
		}

		getArrow() {
			const f = () => this.#count;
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
			other.#count++;
		}
	}

	let counter = new Counter();
</script>

<p>{counter.get()}</p>
