<script lang="ts">
	import { fade } from 'svelte/transition';

	let show = $state(true);
	let resolve: (value: string) => void;
	const promise = new Promise<string>((fulfil) => (resolve = fulfil));

	let show_rejected = $state(true);
	let reject: (error: Error) => void;
	const rejected = new Promise<string>((_, r) => (reject = r));
	let message = $state('');
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => resolve('done')}>resolve</button>
<button onclick={() => (show_rejected = false)}>hide rejected</button>
<button onclick={() => reject(new Error('failed'))}>reject</button>

<output>
	{#if show}
		<div>
			{#await promise}
				<p out:fade|global={{ duration: 100 }}>loading</p>
			{:then value}
				<p>{value}</p>
			{/await}
		</div>
	{/if}
</output>

<output>
	{#if show_rejected}
		<div>
			<svelte:boundary onerror={(error) => (message = (error as Error).message)}>
				{#await rejected}{/await}
				<p out:fade|global={{ duration: 100 }}>loading</p>
			</svelte:boundary>
		</div>
	{/if}
</output>

<output>{message}</output>
