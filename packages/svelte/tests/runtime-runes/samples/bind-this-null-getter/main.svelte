<script lang="ts">
	const get = null;
	let visible = $state(true);
	let values = $state<string[]>([]);
</script>

{#snippet field(set: (input: HTMLInputElement) => void)}
	<input value="literal" bind:this={null, set} />
	<input value="variable" bind:this={get, set} />
{/snippet}

{#if visible}
	{@render field((input) => values.push(input.value))}
{/if}

<button onclick={() => (visible = !visible)}>toggle</button>
<output>{values.join(',')}</output>
