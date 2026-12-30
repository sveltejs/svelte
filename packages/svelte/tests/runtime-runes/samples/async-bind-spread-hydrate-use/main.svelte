<script lang="ts">
	let from_async = $state(true);
	let from_sync = $state(true);
	let files = $state<FileList>();
	let sync_files = $state<FileList>();

	const box = { type: 'checkbox' };
	const upload = { type: 'file' };
	const async_box = await Promise.resolve(box);
	const async_upload = await Promise.resolve(upload);

	function action() {}
</script>

<input {...async_box} bind:checked={from_async} use:action />
<input {...box} bind:checked={from_sync} use:action />
<input {...async_upload} bind:files use:action />
<input {...upload} bind:files={sync_files} use:action />

<output>{from_async} {from_sync} {files?.[0]?.name} {sync_files?.[0]?.name}</output>
