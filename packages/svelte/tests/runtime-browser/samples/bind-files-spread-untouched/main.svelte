<script lang="ts">
	function draft() {
		// only the browser has one
		if (typeof DataTransfer === 'undefined') return;

		const data = new DataTransfer();
		data.items.add(new File(['x'], 'draft.txt'));
		return data.files;
	}

	let with_action = $state(draft());
	let without_action = $state(draft());

	function action() {}
</script>

<form>
	<!-- svelte-ignore action_deprecated -->
	<input type="file" {...{ name: 'with_action' }} bind:files={with_action} use:action />
	<input type="file" {...{ name: 'without_action' }} bind:files={without_action} />
</form>

<output>{with_action?.[0]?.name} {without_action?.[0]?.name}</output>
