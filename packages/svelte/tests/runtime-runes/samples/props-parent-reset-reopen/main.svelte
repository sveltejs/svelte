<script lang="ts">
	import Editor from './Editor.svelte';
	let open = $state(true);
	let name = $state('Alice');
	let spread = $state({ placeholder: 'Dynamic' });

	function toggle() {
		open = !open;
		name = open ? 'Alice' : '';
	}
</script>

<button class="toggle" onclick={toggle}>{open ? 'Close' : 'Open'}</button>
<div class="direct"><Editor {open} {name} /></div>
<div class="mixed"><Editor {...{ placeholder: 'Name' }} {open} {name} /></div>
<div class="dynamic-mixed"><Editor {...spread} {open} {name} /></div>
