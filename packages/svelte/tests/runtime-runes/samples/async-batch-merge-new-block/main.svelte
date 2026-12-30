<script>
	let a = $state(0);
	let b = $state(0);
	let show = $state(false);
	let id = $state(1);
	let tag = $state('em');

	const queued = [];

	function push(v) {
		if (v === 0) return v;
		return new Promise((fulfil) => queued.push(() => fulfil(v)));
	}

	function load(v) {
		console.log('load', v);
		return `data-${v}`;
	}

	function get_tag() {
		console.log('tag', tag);
		return tag;
	}
</script>

<button onclick={() => { a++; b++; }}>a</button>
<button onclick={() => { show = true; b++; }}>show</button>
<button onclick={() => queued.shift()?.()}>resolve</button>

<p>{await push(a)} {b}</p>

{#if show}
	{#await load(id)}
		loading
	{:then value}
		<svelte:element this={get_tag()}>{value}</svelte:element>
	{/await}
{/if}
