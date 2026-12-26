<script lang="ts">
	let visible = $state(true);
	let count = $state(0);
	const pending = new Promise<string>(() => {});

	function hide() {
		visible = false;
		count++;
	}
</script>

<button onclick={hide}>hide</button>
<button onclick={() => (visible = true)}>show</button>

{await (visible ? '' : pending)}
<output>
	{#if visible}
		<p>{count}</p>
		<p>{$state.eager(count)}</p>
	{/if}
</output>
