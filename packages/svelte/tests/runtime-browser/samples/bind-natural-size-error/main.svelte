<script lang="ts">
	let naturalWidth = $state(0);
	let naturalHeight = $state(0);
	let key = $state(0);
</script>

{#key key}
	<img alt="" bind:naturalWidth bind:naturalHeight />
{/key}
<button onclick={() => key++}>replace</button>
<output>{naturalWidth}x{naturalHeight}</output>
