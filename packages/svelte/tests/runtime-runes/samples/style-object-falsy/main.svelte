<script>
	let active = $state(false);
</script>

<div id="conditional" style={{ color: active && 'red', opacity: 0 }}>hi</div>

<button id="toggle" onclick={() => (active = true)}>on</button>