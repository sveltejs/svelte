<script lang="ts">
	let a = $state(0);
	let b = $state(0);
	let c = $state(0);
	let id = $state(0);

	const queued: Record<string, Array<() => void>> = { a: [], c: [] };
	const requests: Array<() => void> = [];

	function push(key: string, v: number) {
		if (v === 0) return v;
		return new Promise<number>((fulfil) => queued[key].push(() => fulfil(v)));
	}

	function load(v: number) {
		// cached
		if (v % 2 === 0) return `data-${v}`;

		return new Promise<string>((fulfil, reject) => {
			requests.push(() => (v === 1 ? fulfil(`data-${v}`) : reject(`error-${v}`)));
		});
	}
</script>

<button onclick={() => { a++; b++; }}>a</button>
<button onclick={() => { c++; b++; id = 2; }}>c, cached</button>
<button onclick={() => { b++; id = 1; }}>request</button>
<button onclick={() => { a++; id = 2; }}>a, cached</button>
<button onclick={() => { c++; id = 3; }}>c, request</button>
<button onclick={() => queued.a.shift()?.()}>resolve a</button>
<button onclick={() => queued.c.shift()?.()}>resolve c</button>
<button onclick={() => requests.shift()?.()}>respond</button>

<p>{await push('a', a)} {await push('c', c)} {b}</p>

<output>
	{#await load(id)}
		loading {b}
	{:then value}
		{value} {b}
	{:catch error}
		{error} {b}
	{/await}
</output>
