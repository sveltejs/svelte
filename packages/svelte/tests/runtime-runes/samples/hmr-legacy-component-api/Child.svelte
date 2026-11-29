<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	let { count = 0, ...rest } = $props();

	const dispatch = createEventDispatcher<{ ping: number }>();

	export function get_count() {
		return count;
	}
</script>

<button class="ping" onclick={() => dispatch('ping', count)}>ping:{count}:{rest.label ?? ''}</button>
