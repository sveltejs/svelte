<script lang="ts">
	import Editor from './Editor.svelte';
	let open = $state(true);
	let name = $state('Alice');

	function toggle() {
		open = !open;
		name = open ? 'Alice' : '';
	}
</script>

<button class="toggle" onclick={toggle}>{open ? 'Close' : 'Open'}</button>
<Editor {open} {name} />
