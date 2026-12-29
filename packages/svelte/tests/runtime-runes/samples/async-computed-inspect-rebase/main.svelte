<script lang="ts">
	let a = $state(0);
	let b = $state(0);
	const gate = Promise.withResolvers<void>();
	const d = $derived(await Promise.resolve(a || b));

	$inspect(d).with((_, value) => console.log(value));
</script>

<button onclick={() => a = 1}>A</button>
<button onclick={() => b = 10}>B</button>
<button onclick={() => gate.resolve()}>resolve A</button>

{await (a && gate.promise) || ''}
<output>{a}/{b}/{d}</output>
{#if b === 10 && d === 10}
	<output>{d}/{$state.eager(d)}</output>
{/if}
