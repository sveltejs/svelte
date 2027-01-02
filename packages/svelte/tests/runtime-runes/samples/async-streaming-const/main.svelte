<script>
	let show = $state(false);
	let value = $state(0);

	function render(n) {
		return n || new Promise(() => {});
	}
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => value++}>increment</button>

{#if show}
	{@const result = await render(value)}
	<p>{result}</p>
{/if}
