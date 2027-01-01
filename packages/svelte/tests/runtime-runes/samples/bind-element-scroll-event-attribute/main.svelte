<script>
	let x = $state(0);
	let y = $state(0);
</script>

<div bind:scrollLeft={x} bind:scrollTop={y} onscroll={() => console.log(x, y)}></div>
