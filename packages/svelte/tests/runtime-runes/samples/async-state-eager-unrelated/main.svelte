<script lang="ts">
	let pending = $state(false);
	let count = $state(0);
	const pair = $derived([count, $state.eager(count)]);

	$effect(() => {
		console.log(pair.join(':'));
	});
</script>

<button onclick={() => (pending = true)}>start</button>
<button onclick={() => count++}>increment</button>

{await (pending ? new Promise<string>(() => {}) : '')}
