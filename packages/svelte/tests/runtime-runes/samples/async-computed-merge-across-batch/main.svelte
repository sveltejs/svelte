<script lang="ts">
	let a = $state(false);
	let unrelated = $state(false);
	let b = $state(0);
	let c = $state(0);
	let x = $state(0);
	let y = $state(0);

	const gate_a = Promise.withResolvers<void>();
	const gate_b = Promise.withResolvers<void>();
	const d = $derived(await Promise.resolve(b + c));
</script>

<button onclick={() => { a = true; x = 1; }}>A</button>
<button onclick={() => unrelated = true}>unrelated</button>
<button onclick={() => b = 2}>B</button>
<button onclick={() => { x = 2; c = 10; }}>C</button>
<button onclick={() => y++}>read</button>
<button onclick={() => gate_a.resolve()}>resolve A</button>
<button onclick={() => gate_b.resolve()}>resolve B</button>

{await (a && gate_a.promise) || ''}
{await (unrelated && gate_b.promise) || ''}
{await (b && gate_b.promise) || ''}

<output>
	<p>{x}/{b}/{c}</p>
	<p>{y}:{d}</p>
	{#each [b + c] as item}
		<p>{y}:{item}</p>
	{/each}
</output>
<output>{$state.eager(d)}</output>
