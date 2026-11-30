<script lang="ts">
	import Detail from './Detail.svelte';
	import { resolve } from './load.js';

	let value = $state(0);
</script>

<button onclick={() => value++}>increment</button>
<button onclick={resolve}>resolve</button>

<svelte:boundary>
	<output>{$effect.pending()}</output>

	{#key value}
		<Detail n={value} />
	{/key}

	{#snippet pending()}
		<p>loading...</p>
	{/snippet}
</svelte:boundary>
