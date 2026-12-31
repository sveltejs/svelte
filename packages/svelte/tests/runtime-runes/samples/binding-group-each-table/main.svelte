<script>
	let bag = $state({ fr: [], de: [], it: [] });
	let codes = $state(['a', 'b']);
	let langs = $state(['fr', 'de']);
</script>

<button onclick={() => langs.unshift('it')}>add column</button>
<button onclick={() => codes.push('c')}>add row</button>

{#each codes as code (code)}
	{#each langs as lang (lang)}
		<input type="checkbox" value={code} name={lang} bind:group={bag[lang]} />
	{/each}
{/each}

<p>fr: {bag.fr.join(',')} de: {bag.de.join(',')} it: {bag.it.join(',')}</p>
