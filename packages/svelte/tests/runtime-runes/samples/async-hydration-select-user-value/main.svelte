<script>
	let value = $state(1);
	let text = $state(1);
	let plain = $state('text a');
	let awaited = $state('a');

	let ids = await Promise.resolve([1, 2]);
</script>

<select id="ids" bind:value>
	{#each ids as id}<option value={id}>{id}</option>{/each}
</select>

<select id="text" bind:value={text}>
	{#each ids as id}<option>{id}</option>{/each}
</select>

<select id="plain" bind:value={plain}>
	<option>text a</option>
	<option>text b</option>
</select>

<select
	id="awaited"
	value={awaited}
	title={await Promise.resolve('title')}
	onchange={(e) => (awaited = e.currentTarget.value)}
>
	<option value="a">A</option>
	<option value="b">B</option>
</select>

<output>{JSON.stringify([value, text, plain, awaited])}</output>
