<script>
	let empty = $state(null);
	let nothing = $state(null);
	let extra = $state(false);

	let disabled_bound = $state('');
	let disabled_fieldset = $state('');
	let disabled_oneway = $state('');
	let disabled_changes = $state(0);

	let focused = $state('a');

	let default_bound = $state('b');
	let default_oneway = $state('b');
	let default_multiple = $state(['b']);
	let default_reactive = $state('b');
	let fallback = $state('a');

	let initially_undefined = $state();
</script>

<select id="empty" value={empty}>
	<option value={null}>None</option>
	<option value="">Empty</option>
	{#if extra}<option value="b">B</option>{/if}
</select>
<select id="nothing" multiple value={nothing}>
	<option value="a">A</option>
	{#if extra}<option value="b">B</option>{/if}
</select>

<select id="disabled-bound" disabled bind:value={disabled_bound}>
	<option value="a">A</option>
	<option value="b">B</option>
</select>
<fieldset disabled>
	<select id="disabled-fieldset" bind:value={disabled_fieldset}>
		<option value="a">A</option>
		<option value="b">B</option>
	</select>
</fieldset>
<select
	id="disabled-oneway"
	disabled
	value={disabled_oneway}
	onchange={(e) => {
		disabled_changes += 1;
		disabled_oneway = e.currentTarget.value;
	}}
>
	<option value="a">A</option>
	<option value="b">B</option>
</select>

<select id="focused" bind:value={focused}>
	<option value="a">A</option>
	<option value="b">B</option>
</select>

<select id="default-bound" bind:value={default_bound} defaultValue="a">
	<option value="a">A</option>
	<option value="b">B</option>
	<option value="c">C</option>
</select>
<select
	id="default-oneway"
	value={default_oneway}
	defaultValue="a"
	onchange={(e) => (default_oneway = e.currentTarget.value)}
>
	<option value="a">A</option>
	<option value="b">B</option>
	<option value="c">C</option>
</select>
<select
	id="default-reactive"
	value={default_reactive}
	defaultValue={fallback}
	onchange={(e) => (default_reactive = e.currentTarget.value)}
>
	<option value="a">A</option>
	<option value="b">B</option>
	<option value="c">C</option>
</select>
<select id="default-multiple" multiple bind:value={default_multiple} defaultValue={['a']}>
	<option value="a">A</option>
	<option value="b">B</option>
	<option value="c">C</option>
</select>

<select
	id="initially-undefined"
	value={initially_undefined}
	onchange={(e) => (initially_undefined = e.currentTarget.value)}
>
	<option value="a">A</option>
	<option value="b">B</option>
</select>

<button id="add" onclick={() => (extra = true)}>add</button>
<button id="fallback" onclick={() => (fallback = 'b')}>fallback</button>
<button id="clear" onclick={() => (focused = undefined)}>clear</button>

<output
	>{JSON.stringify({
		disabled: [disabled_bound, disabled_fieldset, disabled_oneway, disabled_changes],
		focused: String(focused),
		defaults: [default_bound, default_oneway, default_reactive, default_multiple],
		initially_undefined: String(initially_undefined)
	})}</output
>
