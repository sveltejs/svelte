<script lang="ts">
	let key = $state(0);
</script>

<button onclick={() => key++}>Remount</button>

{#key key}
	<video autoplay muted></video>
	<audio muted=""></audio>
{/key}
