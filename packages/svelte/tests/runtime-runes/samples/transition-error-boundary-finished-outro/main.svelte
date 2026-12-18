<script lang="ts">
	import { fade } from 'svelte/transition';

	let show = $state(true);
	let reject: (error: Error) => void;
	const promise = new Promise((_, r) => (reject = r));
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => reject(new Error('rejected'))}>reject</button>

<output>
	{#if show}
		<div>
			<svelte:boundary>
				{#await promise}{/await}
				<p out:fade|global={{ duration: 50 }}>short</p>

				{#snippet failed(error)}
					<p>{(error as Error).message}</p>
				{/snippet}
			</svelte:boundary>
			<p out:fade|global={{ duration: 200 }}>long</p>
		</div>
	{/if}
</output>
