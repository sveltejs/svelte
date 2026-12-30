<script lang="ts">
	class Counter {
		#count = $state(1);
		#doubled = $derived(this.#count * 2);

		get count() {
			return this.#count;
		}

		createHandle() {
			const self = this;
			return new class {
				read() {
					return [self.#count, self.#doubled];
				}

				set(value: number) {
					self.#count = value;
				}
			};
		}
	}

	const counter = new Counter();
	const handle = counter.createHandle();
	const [count, doubled] = handle.read();
	handle.set(5);
</script>

<output>{count} {doubled} {counter.count}</output>
