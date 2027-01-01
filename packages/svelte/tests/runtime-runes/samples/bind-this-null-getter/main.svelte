<script lang="ts">
	let visible = $state(true);
	let values = $state<string[]>([]);
</script>

{#snippet field(set: (input: HTMLInputElement) => void)}
	<input value="test" bind:this={null, set} />
{/snippet}

{#if visible}
	{@render field((input) => values.push(input.value))}
{/if}

<button onclick={() => (visible = !visible)}>toggle</button>
<output>{values.join(',')}</output>
