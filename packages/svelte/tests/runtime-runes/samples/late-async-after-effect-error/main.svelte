<script lang="ts">
	let { enable }: { enable: () => void } = $props();

	let id = $state(0);
	let show = $state(false);

	$effect(() => {
		if (id === 1) throw new Error('oops');
	});

	function load(id: number) {
		console.log(`load ${id}`);
		return Promise.resolve(`item ${id}`);
	}
</script>

<button onclick={() => id++}>next</button>
<button
	onclick={() => {
		enable();
		show = true;
	}}
>
	show
</button>

<output>
	<p>{id} {$effect.pending()}</p>

	{#if show}
		<p>{await load(id)}</p>
	{/if}
</output>
