<script>
	import Nested from './Nested.svelte';
</script>

<Nested>
	<p slot="spread-first" let:value>{value}</p>
	<p slot="spread-last" let:value>{value}</p>
</Nested>
