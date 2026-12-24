<script>
	import { fade } from 'svelte/transition';

	let tag = $state('p');
	let key = $state(false);
</script>

<button onclick={() => (key = !key)}>Toggle</button>

{#key key}
	<div in:fade|global={{ duration: 100 }}>
		<svelte:element this={tag}>child</svelte:element>
	</div>
{/key}
