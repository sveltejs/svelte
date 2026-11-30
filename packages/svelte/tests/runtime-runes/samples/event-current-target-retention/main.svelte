<script lang="ts">
	function handle(event: MouseEvent) {
		console.log(event.currentTarget === event.target);

		// v8 can retain this getter in the event's descriptor cache after `currentTarget`
		// is deleted, so whatever it closes over outlives the dispatch
		console.log(Object.getOwnPropertyDescriptor(event, 'currentTarget')?.get);
	}
</script>

<button onclick={handle}>click</button>
