<script lang="ts">
	let a = $state(0);
	let b = $state({ c: 0 });
	const resolvers: Array<() => void> = [];
	let initial = true;

	function delay() {
		console.log('render');
		if (initial) {
			initial = false;
			return Promise.resolve('ready');
		}
		return new Promise<string>((resolve) => resolvers.push(() => resolve('ready')));
	}
</script>

<button onclick={() => a = 1 - a}>toggle first</button>
<button onclick={() => b = { c: b.c }}>same second</button>
<button onclick={() => resolvers.shift()?.()}>resolve</button>

{#key a, b.c}
	<output>{await delay()}</output>
{/key}
