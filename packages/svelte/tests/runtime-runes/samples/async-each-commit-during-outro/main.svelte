<script lang="ts">
	let reverse = $state(false);
	let value = $state('old');
	let visible = $state(true);
	const gate = Promise.withResolvers<void>();

	function fade() {
		return { duration: 100, tick: () => {} };
	}
</script>

<button onclick={() => reverse = true}>reverse</button>
<button onclick={() => { visible = false; value = 'new'; }}>hide</button>
<button onclick={() => gate.resolve()}>resolve</button>
<button onclick={() => visible = true}>revive</button>

{await (reverse && gate.promise) || ''}
<output>
	{#if visible}
		<div out:fade>
			{#each reverse ? ['fixed', value] : [value, 'fixed'] as item, i (item === 'fixed')}
				<p>{i}: {item}</p>
			{/each}
			<span>{#await gate.promise}pending{:then}ready{/await}</span>
		</div>
	{/if}
</output>
