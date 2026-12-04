<!-- @migration-task Error while migrating Svelte code: `$$slots.default` conflicts with the `children` prop -->
<script>
	export let children;
</script>

{#if $$slots.default}
	{children}
{/if}
