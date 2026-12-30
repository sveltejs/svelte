<!-- svelte-ignore export_let_unused -->
<!-- prettier-ignore -->
<script>
	function foo() {
		// svelte-ignore reactive_declaration_invalid_placement
		$: x = 1;
	}
</script>

<!-- svelte-ignore a11y_something_something -->
<div></div>

<!-- svelte-ignore a11y_something_something, a11y_something_something2 -->
<div></div>

<!-- svelte-ignore reactive_declaration_module_script_dependency -->
<div></div>