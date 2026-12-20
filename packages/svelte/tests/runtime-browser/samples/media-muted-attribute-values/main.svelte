<script lang="ts">
	let key = $state(0);
	const props = { muted: false };
	const tag = 'video';
</script>

<button onclick={() => key++}>Remount</button>

{#key key}
	<audio muted="muted"></audio>
	<video {...props} muted></video>
	<svelte:element this={tag} muted></svelte:element>
	<video muted {...props}></video>
{/key}
