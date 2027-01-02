<script lang="ts">
	import Page from './Page.svelte';

	const state: { host: { name: string } | null } = $state({ host: null });
	let first = $state(true);

	function log() {
		console.log(`host ${state.host!.name}`);
	}
</script>

<button onclick={() => (first = !first)}>toggle</button>

<output>
	{#if first}
		<Page {state} name="one" />
	{:else}
		{#if state.host}
			<p {@attach log}>host</p>
		{:else}
			<p>no host</p>
		{/if}
		<Page {state} name={null} />
	{/if}
</output>
