<script>
	let { ...props } = $props();
</script>

{@render props.children?.({ label: `${props.page ?? ''} of ${props.total ?? ''}`, })}
