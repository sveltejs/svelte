<script>
	let open = $state(false);
	let blocked = $state(true);
</script>

<dialog
	bind:open
	onbeforetoggle={(e) => {
		if (blocked) e.preventDefault();
	}}
>
	visible
</dialog>
<button class="open" onclick={() => (open = true)}>open</button>
<button class="allow" onclick={() => (blocked = false)}>allow</button>
<p>{open}</p>
