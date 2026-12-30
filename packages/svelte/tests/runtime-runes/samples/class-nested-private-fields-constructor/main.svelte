<script lang="ts">
	class Counter {
		#count: number;

		static create() {
			return new class extends Counter {
				constructor() {
					super();
					this.#count = 5;
				}
			};
		}

		constructor() {
			this.#count = $state(0);
		}

		get count() {
			return this.#count;
		}
	}

	const counter = Counter.create();
</script>

<output>{counter.count}</output>
