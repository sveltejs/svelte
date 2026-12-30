<script>
	let item = $state({ open: true });
	let dialog = $state();

	/** @param {any} item */
	function load(item) {
		return new Promise((fulfil) => setTimeout(() => fulfil(!!item), 200));
	}
</script>

{#if item}
	<dialog bind:this={dialog} bind:open={item.open}>
		<button
			onclick={() => {
				dialog.close();
				item = null;
			}}>done</button
		>
	</dialog>
{/if}
<button class="restore" onclick={() => (item = { open: true })}>restore</button>
<p>{await load(item)}</p>
