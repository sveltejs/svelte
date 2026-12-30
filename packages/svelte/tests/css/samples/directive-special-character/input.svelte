<script>
	const enabled = true;
</script>

<!-- svelte-ignore class_directive_deprecated -->
<div class:foo:bar={enabled}>Hello world</div>

<style>
	.foo\:bar {
		color: red;
	}
</style>
