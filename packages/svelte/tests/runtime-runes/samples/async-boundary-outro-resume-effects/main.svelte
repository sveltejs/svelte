<script lang="ts">
	import { fade } from 'svelte/transition';
	import Child from './Child.svelte';

	let show = $state(true);
	const deferred = Promise.withResolvers<string>();
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => (show = true)}>show</button>
<button onclick={() => deferred.resolve('ready')}>resolve</button>

<output>
	{#if show}
		<div transition:fade={{ duration: 100 }}>
			<svelte:boundary>
				<Child promise={deferred.promise} />

				{#snippet pending()}
					<p>pending</p>
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
</output>
