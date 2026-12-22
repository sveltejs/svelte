<script lang="ts">
	class Counter {
		#source = $state.deep({ count: 0 });
		draft: { count: number };

		constructor() {
			this['draft'] = $derived.deep({ count: this.#source.count });
		}

		reset() {
			this.#source = { count: 1 };
		}
	}

	const counter = new Counter();
</script>

<button onclick={() => counter.draft = { count: 10 }}>override</button>
<button onclick={() => counter.draft.count++}>increment</button>
<button onclick={() => counter.reset()}>reset</button>

<output>{counter.draft.count}</output>
