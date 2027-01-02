<script>
	export let value;
	let runs = 0;
	$: value, runs++;
</script>

<p class="value">{value.join(',')}|{runs}</p>
<button class="edit" on:click={() => (value = ['edited'])}>edit</button>
