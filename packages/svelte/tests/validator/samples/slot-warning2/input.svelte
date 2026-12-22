<script>
	import Component from './Component.svelte';
</script>

<Component>
	<!-- svelte-ignore unrelated_warning -->
	<!-- svelte-ignore a11y_no_static_element_interactions, slot_attribute_deprecated -->
	<div slot='foo' onclick={() => {}}>hi!</div>
</Component>
