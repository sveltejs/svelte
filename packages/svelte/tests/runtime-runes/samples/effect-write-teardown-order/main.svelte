<script lang="ts">
	let run = $state(false);
	let a = $state(0);
	let b = $state(0);

	$effect(() => {
		if (run) a = 1;
	});

	$effect(() => {
		if (run) b = 1;
	});
</script>

<button onclick={() => (run = true)}>run</button>

{#if a + b < 2}
	<i {@attach () => () => console.log(`a ${a}, b ${b}`)}></i>
{/if}
