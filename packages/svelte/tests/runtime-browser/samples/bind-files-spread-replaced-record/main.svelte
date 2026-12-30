<script lang="ts">
	let record = $state<{ files?: FileList }>({});

	function action() {}
</script>

<!-- svelte-ignore action_deprecated -->
<input type="file" {...{ name: 'upload' }} bind:files={record.files} use:action />
<button onclick={() => (record = {})}>next</button>

<output>{record.files?.[0]?.name}</output>
