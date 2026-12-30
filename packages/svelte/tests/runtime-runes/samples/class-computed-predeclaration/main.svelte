<script>
	let x = 'x';
	const y = `y`;

	class Counter {
		[x];
		[y];

		constructor() {
			this.x = $state(21);
			this.y = $derived(this.x * 2);
		}
	}

	const counter = new Counter();
</script>

<button onclick={() => counter.x++}>{counter.x} {counter.y}</button>
