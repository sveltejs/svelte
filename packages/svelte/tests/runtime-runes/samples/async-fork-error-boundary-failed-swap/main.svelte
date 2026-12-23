<script>
	import { fork } from 'svelte';

	let swapped = $state(false);

	/** @type {import('svelte').Fork} */
	let f;

	function fail() {
		throw new Error('oops');
	}
</script>

{#snippet a()}a{/snippet}
{#snippet b()}b{/snippet}

<button onclick={() => (f = fork(() => (swapped = true)))}>fork</button>
<button onclick={() => f.discard()}>discard</button>
<button onclick={() => f.commit()}>commit</button>

<output>
	<svelte:boundary failed={swapped ? b : a}>
		{fail()}
	</svelte:boundary>
</output>
