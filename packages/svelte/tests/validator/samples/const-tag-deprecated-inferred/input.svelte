<script lang="ts">
	let count = $state(1);
</script>

{#if true}
	{@const doubled = count * 2}
	<!-- svelte-ignore const_tag_deprecated -->
	{@const tripled = count * 3}
	{const quadrupled = $derived(count * 4)}
	{doubled} {tripled} {quadrupled}
{/if}
