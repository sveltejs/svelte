<svelte:options customRenderer={null} />

<script lang="ts">
	import Label from './Label.svelte';

	let items = $state(['a', 'b', 'c']);

	export function reverse() {
		items = items.toReversed();
	}

	export function remove_first() {
		items = items.slice(1);
	}
</script>

<section shared>
	{#each items as item (item)}<Label text={item} />{/each}
</section>
