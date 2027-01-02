<script lang="ts">
	let show = $state(false);
	let value = $state(0);
	const queue: Array<() => void> = [];

	function render(n: number) {
		return new Promise<number>((resolve) => queue.push(() => resolve(n)));
	}
</script>

<button onclick={() => show = true}>show</button>
<button onclick={() => value++}>increment</button>
<button onclick={() => queue.shift()?.()}>resolve</button>

<output>
	{value}
	{#if show}<p>{await render(value)}</p>{/if}
</output>
