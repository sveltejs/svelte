<script lang="ts">
	let from_field = $state<string>();
	let files = $state<FileList>();
	let files_with_action = $state<FileList>();

	// the shape of a remote form field
	const field = {
		type: 'file',
		multiple: true,
		get files() {
			// the server has no submitted value
			if (!(globalThis as any).hydrating_client) return null;

			const data = new DataTransfer();
			if (from_field) data.items.add(new File(['x'], from_field));
			return data.files;
		}
	};

	function action() {}
</script>

<form>
	<input name="plain" {...field} bind:files />
	<!-- svelte-ignore action_deprecated -->
	<input name="with_action" {...field} bind:files={files_with_action} use:action />
</form>
<button onclick={() => (from_field = 'from-field.txt')}>set from field</button>

<output>{files?.[0]?.name} {files_with_action?.[0]?.name}</output>
