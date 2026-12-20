<script lang="ts">
	let x = $state(0);

	for ([x] of await [[2]]);
</script>

<p>{x}</p>
