<script>
	let open = $state(false);
</script>

<label><input type="checkbox" bind:checked={open} /> preview</label>
<dialog bind:open>preview</dialog>
<p>{open}</p>
