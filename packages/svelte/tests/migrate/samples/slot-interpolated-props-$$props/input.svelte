<script>
	export let page;
</script>

<slot label="{page} of {$$props.total}" single={page} {page} />
