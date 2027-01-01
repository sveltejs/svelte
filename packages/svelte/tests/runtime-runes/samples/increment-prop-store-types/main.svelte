<script lang="ts">
	import { writable } from 'svelte/store';

	let { bigint = 1n, string = '5' as any } = $props();

	let bigint_derived = $derived(bigint);
	let string_derived = $derived(string);

	const bigint_store = writable(1n);
	const string_store = writable<any>('5');

	// the return value of each kind of update, followed by the final value
	const rows = {
		'bigint derived': [bigint_derived++, --bigint_derived, bigint_derived--, ++bigint_derived, bigint_derived],
		'string derived': [string_derived++, ++string_derived, string_derived--, --string_derived, string_derived],
		'bigint prop': [bigint++, --bigint, bigint--, ++bigint, bigint],
		'bigint store': [$bigint_store++, --$bigint_store, $bigint_store--, ++$bigint_store, $bigint_store],
		'string prop': [string++, ++string, string--, --string, string],
		'string store': [$string_store++, ++$string_store, $string_store--, --$string_store, $string_store]
	};

	function format(value: unknown) {
		return typeof value === 'bigint' ? `${value}n` : JSON.stringify(value);
	}
</script>

<output>
	{#each Object.entries(rows) as [name, values]}
		<p>{name}: {values.map(format).join(' ')}</p>
	{/each}
</output>
