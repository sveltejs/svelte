<script>
	let item = $state.raw({ a: { b: 'hi' } });
	let shared = $state(0);
	let open = $state(false);
	let clear = $state(false);

	$effect(() => {
		if (clear) {
			item = undefined;
			shared = 2;
		}
	});
</script>

<button onclick={() => { open = true; shared = 1; }}>start pending</button>
<button onclick={() => { clear = true; }}>clear item</button>

<p>{shared}</p>

{#if item}
	{#if item.a}<span>{item.a.b}</span>{/if}
{/if}

{#if open}
	{await new Promise(() => {})}
{/if}
