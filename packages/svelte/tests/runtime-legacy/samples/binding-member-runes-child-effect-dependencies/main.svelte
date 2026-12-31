<script>
	import Child from './Child.svelte';
	import { reset, rows, texts } from './rows.svelte.js';

	// the module is shared between tests
	reset();

	let locale = 'en';
	let local = { en: '', fr: '' };
	let replaced = { value: '' };
</script>

<button on:click={() => (locale = 'fr')}>locale</button>
<button
	on:click={() => {
		rows[0] = { en: { text: '' }, fr: { text: '' } };
		replaced = { value: '' };
	}}>replace</button
>

{#each rows as { [locale]: { text } }}<Child bind:value={text} />{/each}
{#each texts[locale] as text}<Child bind:value={text} />{/each}
<Child bind:value={local[locale]} />
<Child bind:value={replaced.value} />

<p>rows: {rows[0].en.text}, {rows[0].fr.text}</p>
<p>texts: {texts.en[0]}, {texts.fr[0]}</p>
<p>local: {local.en}, {local.fr}</p>
<p>replaced: {replaced.value}</p>
