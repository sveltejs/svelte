<script>
	const defaults = { value: 'spread' };
</script>

<slot name="spread-first" {...defaults} value="explicit" />
<slot name="spread-last" value="explicit" {...defaults} />
