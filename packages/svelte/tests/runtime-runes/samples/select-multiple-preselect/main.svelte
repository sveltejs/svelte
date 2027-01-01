<script lang="ts">
	let multiple = $state(true);
</script>

<select MULTIPLE={true}>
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

<select multiple={true}>
	<option>A</option>
	<option selected={true}>B</option>
	<option selected={true}>C</option>
</select>

<select {multiple} value={[]}>
	<option selected>A</option>
	<option selected>B</option>
</select>

<select multiple={!multiple}>
	<option selected>A</option>
	<option>B</option>
</select>

<select {...{}}>
	<option selected>A</option>
	<option selected>B</option>
</select>

<select multiple={!multiple} defaultValue="B">
	<option>A</option>
	<option>B</option>
</select>

<select multiple={undefined}>
	<option>A</option>
</select>

<button onclick={() => (multiple = !multiple)}>toggle</button>
