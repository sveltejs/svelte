<script>
	import { onMount } from 'svelte';

	let multiple = $state(['a']);

	let counted = $state('a');
	let count = $state(0);

	let options = $state('a');
	let options_log = $state([]);
	let values = $state({ b: 'b' });

	let superseded = $state('a');
	let superseded_log = $state([]);
	let superseded_select;

	let updated = $state('a');
	let updated_log = $state([]);

	let text = $state(1);
	let one = $state(1);

	let added = $state(['a', 'b']);
	let defaults = $state(['a']);

	/** @param {HTMLElement} node */
	function noop(node) {}

	onMount(() => {
		superseded_select.value = 'c';
		updated = 'c';
	});
</script>

<!-- an action defers the binding to an effect, which must not depend on what the setter reads -->
<!-- svelte-ignore action_deprecated -->
<select id="multiple" multiple use:noop bind:value={multiple}>
	<option value="a">A</option>
	<option value="b">B</option>
</select>
<!-- svelte-ignore action_deprecated -->
<select
	id="counted"
	use:noop
	bind:value={() => counted, (v) => ((counted = v), (count += 1))}
>
	<option value="a">A</option>
	<option value="b">B</option>
</select>

<!-- setting the option's value notifies the observer before the events are replayed -->
<select
	id="options"
	value={options}
	onchange={(e) => {
		options = e.currentTarget.value;
		options_log.push(options);
	}}
>
	<option value="a">A</option>
	<option value={values.b}>B</option>
</select>

<!-- the app selects something else before the events are replayed -->
<select
	id="superseded"
	bind:this={superseded_select}
	value={superseded}
	onchange={(e) => superseded_log.push(e.currentTarget.value)}
>
	<option value="a">A</option>
	<option value="b">B</option>
	<option value="c">C</option>
</select>
<select
	id="updated"
	value={updated}
	onchange={(e) => updated_log.push(e.currentTarget.value)}
>
	<option value="a">A</option>
	<option value="b">B</option>
	<option value="c">C</option>
</select>

<!-- a number, next to an option that is just text -->
<select id="text" bind:value={text}>
	<option>{one}</option>
	<option>All</option>
</select>

<!-- changing what a reset restores leaves the selection alone -->
<select id="added" multiple bind:value={added}>
	{#each ['a', 'b', 'c'] as id}
		<option value={id} selected={defaults.includes(id)}>{id}</option>
	{/each}
</select>

<output
	>{JSON.stringify({
		multiple,
		counted: [counted, count],
		options: [options, options_log],
		superseded: [superseded, superseded_log],
		updated: [updated, updated_log],
		text,
		added
	})}</output
>
