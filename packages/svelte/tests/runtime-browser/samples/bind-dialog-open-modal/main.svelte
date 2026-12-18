<script>
	let open = $state(false);

	/** @param {HTMLDialogElement} node */
	function modal(node) {
		node.showModal();
	}
</script>

<!-- svelte-ignore action_deprecated -->
<dialog use:modal bind:open>
	<button onclick={() => (open = false)}>close</button>
</dialog>
<p>{open}</p>
