<!-- @migration-task Error while migrating Svelte code: This migration would change the name of a slot (children to children_1) making the component unusable -->
<script>
	export let children;
</script>

{#if $$slots.default}
	{children}
{/if}