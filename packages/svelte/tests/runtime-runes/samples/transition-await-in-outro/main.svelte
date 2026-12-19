<script lang="ts">
	import { fade } from 'svelte/transition';

	let show = $state(true);
	let resolve: (value: string) => void;
	const promise = new Promise<string>((fulfil) => (resolve = fulfil));
</script>

<button onclick={() => (show = false)}>hide</button>
<button onclick={() => resolve('done')}>resolve</button>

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
