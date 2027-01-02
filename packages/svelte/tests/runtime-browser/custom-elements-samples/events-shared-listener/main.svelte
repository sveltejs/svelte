<svelte:options customElement="my-ping" />

<script>
	import { createEventDispatcher } from 'svelte';

	export const fire = createEventDispatcher();
</script>
