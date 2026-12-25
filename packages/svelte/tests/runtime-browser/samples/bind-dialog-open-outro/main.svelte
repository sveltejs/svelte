<script>
	import { fade } from 'svelte/transition';

	let item = $state({ open: true });
	let dialog = $state();
</script>

{#key item}
	<dialog out:fade={{ duration: 100 }} bind:this={dialog} bind:open={item.open}>
		<button
			onclick={() => {
				dialog.close();
				item = { open: true };
			}}>next</button
		>
	</dialog>
{/key}
<p>{item.open}</p>
