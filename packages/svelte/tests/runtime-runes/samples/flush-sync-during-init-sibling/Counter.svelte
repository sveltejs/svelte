<script lang="ts">
	let count = $state(0);

	$effect(() => {
		console.log(count);
	});
</script>

<button onclick={() => count++}>increment</button>
<output>{count}</output>
