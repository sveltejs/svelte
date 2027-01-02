<script>
	let active = $state(true);
</script>

<div class:active></div>

<style>
	[class~="ACTIVE" i] { color: red; }
	[class~="active" i] { color: green; }
	[class~="active"] { color: blue; }
	[class~="missing" i] { color: pink; }
	.ACTIVE { color: orange; }
</style>
