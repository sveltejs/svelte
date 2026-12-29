<script lang="ts">
	let { onmount }: { onmount: () => void } = $props();

	$effect(() => onmount());

	$effect(() => {
		// runs after `onmount`, i.e. once this component is about to be removed
	});
</script>

child
