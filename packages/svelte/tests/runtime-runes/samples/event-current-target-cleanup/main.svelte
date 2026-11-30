<script lang="ts">
	import { on } from 'svelte/events';

	function record(event: MouseEvent) {
		console.log(event.currentTarget === event.target);
		console.log(Object.getOwnPropertyDescriptor(event, 'currentTarget')?.get);
	}
</script>

<button onclick={record}>Bubbling</button>
<button onclick={(event) => {
	record(event);
	event.stopPropagation();
}}>Stopped</button>
<div {@attach (node) => on(node, 'click', () => {})}>
	<button onclick={record}>Native listener boundary</button>
</div>
