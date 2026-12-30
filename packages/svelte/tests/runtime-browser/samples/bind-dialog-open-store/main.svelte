<script>
	import { writable } from 'svelte/store';

	const ui = writable({ open: false, focused: false, count: 0 });
	let dialog;
</script>

<button class="open" onclick={() => dialog.showModal()}>open</button>
<dialog bind:this={dialog} bind:open={$ui.open}>
	<input bind:focused={$ui.focused} />
	<button
		class="close"
		onclick={() => {
			dialog.close();
			$ui.count += 1;
		}}>close</button
	>
</dialog>
<p>{$ui.open} {$ui.count}</p>
