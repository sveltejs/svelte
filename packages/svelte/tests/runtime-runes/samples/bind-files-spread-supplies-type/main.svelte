<script lang="ts">
	let files = $state<FileList | null>(null);
	const attrs: { type: string } = { type: 'file' };
</script>

<input {...attrs} bind:files />
<output>{files?.length ?? 0}</output>
