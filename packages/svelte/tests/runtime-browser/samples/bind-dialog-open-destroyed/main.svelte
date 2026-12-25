<script>
	let item = $state({ open: true });
	let dialog = $state();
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
