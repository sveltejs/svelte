<script>
	let bag = $state({ t: [], d: [], l: [], f: [], a: [] });
	let shared = $state([]);
</script>

{#snippet pair(name)}
	<p class="own">
		<input type="checkbox" value="a" bind:group={bag[name]} />
		<input type="checkbox" value="b" bind:group={bag[name]} />
		{name}: {bag[name].join(',')}
	</p>
{/snippet}

{#snippet one(value)}
	<input class="shared" type="checkbox" {value} bind:group={shared} />
{/snippet}

{#snippet field(name, value)}
	<input class="field" type="checkbox" {value} bind:group={bag[name]} />
{/snippet}

{#snippet alias(value)}
	{@const target = bag}
	<input class="alias" type="checkbox" {value} bind:group={target.a} />
{/snippet}

{@render pair('t')}
{@render pair('d')}
{@render pair('l')}

{@render one('x')}
{@render one('y')}
<p class="shared">{shared.join(',')}</p>

{@render field('f', 'x')}
{@render field('f', 'y')}
<p class="field">{bag.f.join(',')}</p>

{@render alias('x')}
{@render alias('y')}
<p class="alias">{bag.a.join(',')}</p>
