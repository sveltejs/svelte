<script lang="ts">
	class Counter {
		#count = $derived(1);
		#fallback = $state(0);

		createHandle() {
			const self = this;
			return new class {
				#fallback = -1;
				#count_1 = 0;
				#_count = 0;
				#_count_1 = 0;
				// The backing field must not shadow the getter for Counter.#count.
				count = $state(0);

				read(counter: Counter | null) {
					return counter?.#count ?? this.#fallback + this.#count_1 + this.#_count + this.#_count_1;
				}

				increment() {
					this.count = ++self.#count;
				}
			};
		}
	}

	const counter = new Counter();
	const handle = counter.createHandle();
	handle.increment();
</script>

<output>{handle.count} {handle.read(counter)} {handle.read(null)}</output>
