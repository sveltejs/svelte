<script lang="ts">
	const key = Symbol('id');
	const other = Symbol('id');
	const index = 1;
	const record = { [key]: 'picked', [other]: 'also', 'Symbol(id)': 'textual', 1: 'one' };

	let { [key]: picked, ...rest } = $state(record);
	let { [key]: raw_picked, ...raw } = $state.raw(record);
	let { [key]: derived_picked, [index]: one, ...derived } = $derived(record);
</script>

<output>{picked} {key in rest} {rest[other]} {rest['Symbol(id)']}</output>
<output>{raw_picked} {key in raw} {raw['Symbol(id)']}</output>
<output>{derived_picked} {key in derived} {derived['Symbol(id)']} {one} {index in derived}</output>
