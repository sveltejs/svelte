<script lang="ts">
	let a = $state(0);
	let b = $state(0);
	let id = $state(0);

	const queued: Array<() => void> = [];
	const requests: Array<() => void> = [];

	function push(v: number) {
		if (v === 0) return v;
		return new Promise<number>((fulfil) => queued.push(() => fulfil(v)));
	}

	function load(v: number) {
		console.log('load', v);

		// cached
		if (v !== 2 && v !== 4) return `data-${v}`;

		return new Promise<string>((fulfil, reject) => {
			requests.push(() => (v === 2 ? fulfil(`data-${v}`) : reject(`error-${v}`)));
		});
	}
</script>

<button onclick={() => { a++; b++; }}>a</button>
<button onclick={() => { id++; b++; }}>id</button>
<button onclick={() => requests.pop()?.()}>respond</button>
<button onclick={() => queued.shift()?.()}>resolve</button>

<p>{await push(a)} {b}</p>

<output>
	{#await load(id)}
		loading {b}
	{:then value}
		{value} {b}
	{:catch error}
		{error} {b}
	{/await}
</output>
