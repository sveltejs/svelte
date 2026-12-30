<script lang="ts">
	let { row }: { row: { name: string } | null } = $props();
	let text = $state('');

	$effect(() => {
		text = row?.name ?? '';
	});
</script>

<button onclick={() => (text = 'draft')}>edit</button>
<output>{text}</output>
