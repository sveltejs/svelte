<script lang="ts">
	import { fade } from 'svelte/transition';

	let visible = $state(true);
	let hide = $state(false);
	let count = $state(1);
	let items = $state(['x']);
	const keys = ['a', 'b'];

	$effect(() => {
		if (hide) {
			count = 2;
			items = [];
		}
	});

	$effect(() => {
		if (hide) visible = false;
	});
</script>

<button onclick={() => (hide = true)}>hide</button>
<button onclick={() => (visible = true)}>show</button>

<output>
	{#if visible}
		<div out:fade>
			<p>
				{#each keys.slice(0, count) as key}
					<kbd>{key}</kbd>
				{/each}
			</p>
			<span>
				{#each items as item}
					<em>{item}</em>
				{:else}
					<i
						{@attach () => {
							console.log('empty');
						}}>empty</i
					>
				{/each}
			</span>
		</div>
	{/if}
</output>
