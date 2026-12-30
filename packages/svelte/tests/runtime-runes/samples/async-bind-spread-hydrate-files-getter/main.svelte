<script lang="ts">
	let early = $state<FileList>();
	let late = $state<FileList>();

	// the shape of a remote form field
	const field = {
		type: 'file',
		get files() {
			return (globalThis as any).empty_files ?? null;
		}
	};
	const delayed = await Promise.resolve(field);
</script>

<input {...delayed} bind:files={early} />
<input {...field} bind:files={late} />

<output>{early?.[0]?.name} {late?.[0]?.name}</output>
