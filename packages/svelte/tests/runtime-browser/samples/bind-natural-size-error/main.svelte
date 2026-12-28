<script lang="ts">
	let naturalWidth = $state(0);
	let naturalHeight = $state(0);
</script>

<img alt="" bind:naturalWidth bind:naturalHeight />
<output>{naturalWidth}x{naturalHeight}</output>
