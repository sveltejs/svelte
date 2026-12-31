<script>
	export let obj;
	let runs = 0;
	$: obj, runs++;
</script>

<button class="inner" on:click={() => (obj = { x: 99 })}>override-inner</button>
<p>{obj.x} ({runs})</p>
