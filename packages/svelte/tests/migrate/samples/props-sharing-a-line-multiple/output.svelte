<script>
	let { a, b } = $props();
	let c = $state(1);
</script>

<button onclick={() => c++}>{a}{b}{c}</button>
