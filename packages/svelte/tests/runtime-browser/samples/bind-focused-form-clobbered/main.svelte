<script lang="ts">
	let focused = $state(false);
</script>

<form tabindex="-1" bind:focused><input name="getRootNode" /></form>
<output>{focused}</output>
