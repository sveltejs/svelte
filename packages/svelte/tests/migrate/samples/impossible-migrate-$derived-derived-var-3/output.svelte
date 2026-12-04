<!-- @migration-task Error while migrating Svelte code: `<slot name="derived">` conflicts with the `derived` declaration -->
<script>
	let derived;
</script>
<Component>
	<slot name="derived" slot="derived" />
</Component>
