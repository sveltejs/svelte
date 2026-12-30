<script>
	class Counter {
		[await Promise.resolve('count')] = $state(21);
		double = $derived(this.count * 2);
	}

	const counter = new Counter();
</script>

<button onclick={() => counter.count++}>{counter.double}</button>
