<script lang="ts">
	let open = $state(false);
</script>

<button aria-expanded={open} onclick={() => (open = !open)}>toggle</button>
<div hidden={!open}>content</div>
