<script lang="ts">
	const data = await Promise.resolve({ draft: (globalThis as any).draft_files });
	let files = $state<FileList>(data.draft);
</script>

<input type="file" {...{ name: 'upload' }} bind:files />

<output>{files?.[0]?.name}</output>
