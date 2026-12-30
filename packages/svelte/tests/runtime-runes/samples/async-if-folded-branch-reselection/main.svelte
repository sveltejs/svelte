<script lang="ts">
	let show = $state(true);
	let value = $state(0);
	const gate = Promise.withResolvers<void>();

	async function wait(n: number) {
		if (n) await gate.promise;
	}

	async function load() {
		console.log('loading');
		await gate.promise;
		return 'done';
	}
</script>

<button
	onclick={() => {
		show = false;
		value = 1;
	}}>hide</button
>
<button
	onclick={() => {
		show = true;
		value = 2;
	}}>show</button
>
<button onclick={() => (value = 3)}>update</button>
<button onclick={() => gate.resolve()}>resolve</button>

{await wait(value)}
<output>
	{#if show}
		{#if value === 3}{await load()}{:else}{value}{/if}
	{/if}
</output>
