<script lang="ts">
	let from_spread = $state(true);
	let with_static_type = $state(true);
	let files = $state<FileList>();

	const box = await Promise.resolve({ type: 'checkbox', defaultChecked: true });
	const defaults = await Promise.resolve({ defaultChecked: true });
	const upload = await Promise.resolve({ type: 'file' });
</script>

<input {...box} bind:checked={from_spread} />
<input type="checkbox" {...defaults} bind:checked={with_static_type} />
<input {...upload} bind:files />

<output>{from_spread} {with_static_type} {files?.[0].name}</output>
