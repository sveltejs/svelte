<script lang="ts">
	const text = 'hi 👋!';
</script>

{#each text as char, i}
	<span title={char}>{i}: {char}</span>
{/each}
