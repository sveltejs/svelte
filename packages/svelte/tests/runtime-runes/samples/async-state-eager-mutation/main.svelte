<script lang="ts">
	import { untrack } from 'svelte';

	let pending = $state(false);
	let mutate = $state(false);
	let count = $state(0);
</script>

<button onclick={() => (pending = true)}>start</button>
<button onclick={() => (mutate = true)}>mutate</button>

{await (pending ? new Promise<string>(() => {}) : '')}
<output>
	<svelte:boundary>
		{$state.eager(mutate && untrack(() => count++))}
		{#snippet failed(error)}
			<p>{error.message.split('\n')[0]}</p>
		{/snippet}
	</svelte:boundary>
	<p>{count}</p>
</output>
