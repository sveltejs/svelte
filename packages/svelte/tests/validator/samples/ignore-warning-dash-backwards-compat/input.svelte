<script module>
	let foo = 0;

	export function update() {
		foo += 1;
	}
</script>

<script>
	function baz() {
		// svelte-ignore non-top-level-reactive-declaration
		$: x = 1;
	}

	// svelte-ignore module-script-reactive-declaration
	$: bar = foo;
</script>

<!-- svelte-ignore a11y-missing-attribute -->
<div>
	<img src="this-is-fine.jpg">
</div>

<!-- svelte-ignore a11y-misplaced-scope -->
<div scope></div>

<!-- svelte-ignore a11y-missing-attribute a11y-misplaced-scope -->
<div>
	<img src="this-is-fine.jpg">
	<div scope></div>
</div>
