<script>
	let a = $state({ open: false });
	let b = $state({ id: 1, open: false });
</script>

<button onclick={() => (a.open = true)}>clear</button>
<button onclick={() => (b.open = true)}>replace</button>

{#if a}
	<dialog
		id="clear"
		bind:open={a.open}
		onbeforetoggle={(e) => {
			e.preventDefault();
			a = null;
		}}
	></dialog>
{/if}

{#each [b] as item (item.id)}
	<dialog
		id="replace"
		bind:open={b.open}
		onbeforetoggle={(e) => {
			if (item.id !== 1) return;
			e.preventDefault();
			b = { id: 2, open: true };
		}}
	></dialog>
{/each}

<p>{JSON.stringify(a)}</p>
<p>{JSON.stringify(b)}</p>
