<svelte:options accessors={true} tag="my-el" immutable={true} />

<script>
	const text = '<svelte:options tag="inside-script" />';
</script>

<!-- <svelte:options tag="inside-comment" /> -->
<div tag="plain-attribute">{text}</div>
