<script lang="ts">
	let items = [['a'], ['b']];
	let last = '';
	let key = '';

	$: upper = (last + key).toUpperCase();
	$: {
		for ([last] of items) {}
		for (key in { c: 1 }) {}
	}
</script>

<button on:click={() => (last = 'manual')}>override</button>
<button on:click={() => (items = [['d']])}>replace</button>
<output>{upper}</output>
