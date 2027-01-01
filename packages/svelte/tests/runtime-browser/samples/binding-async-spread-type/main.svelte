<script lang="ts">
	const data = new DataTransfer();
	data.items.add(new File(['hello'], 'hello.txt'));

	let files = $state(data.files);
	let checked = $state<boolean>();
	const upload = await Promise.resolve({ type: 'file' });
</script>

<form>
	<input name="upload" {...upload} bind:files />
	<input {...await Promise.resolve({ type: 'checkbox', defaultChecked: true })} bind:checked />
	<output>{checked}</output>
</form>
