<svelte:options customElement="custom-element" />

<script>
	// svelte-ignore event_dispatcher_deprecated
	import { createEventDispatcher } from "svelte";

	const dispatch = createEventDispatcher();
</script>

<button on:click={() => dispatch("custom", "foo")}>bubble click</button>
