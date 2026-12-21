<script>
	let a = $state(0);
	let b = $state(0);
	let trigger = $state(0);
	let visible = $state(false);

	const queued = [];

	function push(v) {
		if (v === 0) return v;
		return new Promise((fulfil) => queued.push(() => fulfil(v)));
	}

	$effect(() => {
		if (trigger === 0) return;
		visible = true;
		b = trigger;
	});
</script>

<button onclick={() => { a++; b++; }}>a</button>
<button onclick={() => trigger++}>trigger</button>
<button onclick={() => queued.shift()?.()}>resolve</button>

<p>{await push(a)} {b}</p>

{#if visible}
	<span>visible</span>
{/if}
