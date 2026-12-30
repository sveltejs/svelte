<script>
	const attrs = { value: ['a'] };
	let defaults = $state(['a']);
	let single = $state('a');
	let className = $state('one');
</script>

<form>
	<select multiple defaultValue={defaults} class={className}>
		<option value="a">A</option>
		<option value="b">B</option>
		<option value="c">C</option>
	</select>
	<select {...{ multiple: true, defaultValue: defaults, class: className }}>
		<option value="a">A</option>
		<option value="b">B</option>
		<option value="c">C</option>
	</select>
	<select defaultValue={single}>
		<option value="a">A</option>
		<option value="b">B</option>
		<option value="c">C</option>
	</select>
	<select multiple {...attrs} defaultValue={defaults}>
		<option>a</option>
		<option>b</option>
		<option>c</option>
	</select>
	<button type="button" class="push" onclick={() => defaults.push('b')}>Push</button>
	<button type="button" class="remove" onclick={() => defaults.splice(0, 1)}>Remove</button>
	<button type="button" class="replace" onclick={() => (defaults = ['c'])}>Replace</button>
	<button type="button" class="index" onclick={() => (defaults[0] = 'a')}>Index</button>
	<button type="button" class="single" onclick={() => (single = 'b')}>Single</button>
	<button type="button" class="change-class" onclick={() => (className = 'two')}>Class</button>
	<input type="reset" value="Reset" />
</form>
