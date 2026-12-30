<!-- svelte-ignore unused-export-let -->
<!-- prettier-ignore -->
<script>
	function foo() {
		// svelte-ignore non-top-level-reactive-declaration
		$: x = 1;
	}
</script>

<!-- svelte-ignore a11y-something-something -->
<div></div>

<!-- svelte-ignore a11y-something-something a11y-something-something2 -->
<div></div>

<!-- svelte-ignore module-script-reactive-declaration -->
<div></div>