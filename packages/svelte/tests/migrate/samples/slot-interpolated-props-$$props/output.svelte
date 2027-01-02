<script>
	let { ...props } = $props();
</script>

{@render props.children?.({ label: `${props.page ?? ''} of ${props.total ?? ''}`, single: props.page, page: props.page, })}
