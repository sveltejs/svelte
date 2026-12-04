<script>
	let multiple = $state(true);
</script>

<select multiple>
	<option selected>static a</option>
	<option selected>static b</option>
	<option>static c</option>
</select>

<select multiple={true}>
	<option selected>literal a</option>
	<option selected>literal b</option>
	<option>literal c</option>
</select>

<select {...{ multiple: true }}>
	<option selected>spread a</option>
	<option selected>spread b</option>
	<option>spread c</option>
</select>

<select multiple={''}>
	<option selected>empty a</option>
	<option selected>empty b</option>
	<option>empty c</option>
</select>

<select {...{ multiple: true, defaultValue: ['b'] }}>
	<option value="a" selected>default a</option>
	<option value="b" selected>default b</option>
	<option value="c">default c</option>
</select>

<select {multiple}>
	<option selected>dynamic a</option>
	<option selected>dynamic b</option>
	<option>dynamic c</option>
</select>

<button onclick={() => (multiple = !multiple)}>toggle</button>
