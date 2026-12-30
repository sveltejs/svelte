<script>
	import { fade } from 'svelte/transition';

	let visible = $state(true);
	let open = $state(true);
	let dialog = $state();
</script>

{#if visible}
	<dialog out:fade={{ duration: 300 }} bind:this={dialog} bind:open>
		<button
			onclick={() => {
				dialog.close();
				visible = false;
			}}>dismiss</button
		>
	</dialog>
{/if}
<button class="show" onclick={() => (visible = true)}>show</button>
<p>{open}</p>
