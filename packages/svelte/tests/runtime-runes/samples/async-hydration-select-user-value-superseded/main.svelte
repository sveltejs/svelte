<script>
	let { wait } = $props();

	let live = $state('a');
	let log = $state([]);

	let multiple = $state([]);
	let single = $state(null);

	let ids = $derived((await wait()) && [1, 2]);
</script>

<select
	id="live"
	title={await wait()}
	value={live}
	onchange={(e) => {
		live = e.currentTarget.value;
		log.push(live);
	}}
>
	<option value="a">A</option>
	<option value="b">B</option>
	<option value="c">C</option>
</select>

<select id="multiple" multiple bind:value={multiple}>
	{#each ids as id}<option>{id}</option>{/each}
</select>

<select id="single" bind:value={single}>
	{#each ids as id}<option>{id}</option>{/each}
</select>

<output>{JSON.stringify([log, multiple, single])}</output>
