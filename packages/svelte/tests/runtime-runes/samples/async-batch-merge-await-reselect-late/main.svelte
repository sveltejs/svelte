<script lang="ts">
	let a = $state(0);
	let b = $state(0);
	let c = $state(0);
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
		if (v < 2) return `data-${v}`;

		return new Promise<string>((_, reject) => requests.push(() => reject(`error-${v}`)));
	}
</script>

<button onclick={() => { a++; b++; id = 1; }}>cached</button>
<button onclick={() => { c++; b++; id = 2; }}>request</button>
<button onclick={() => requests.shift()?.()}>reject</button>
<button onclick={() => queued.shift()?.()}>shift</button>
<button onclick={() => queued.pop()?.()}>pop</button>

<p>{await push(a)} {await push(c)} {b}</p>

<output>
	{#await load(id)}
		loading {b}
	{:then value}
		{value} {b}
	{:catch error}
		{error} {b}
	{/await}
</output>
