<script lang="ts">
	import { onMount } from 'svelte';

	let first = $state({});
	let second = $state({});

	onMount(() => {
		first = { autofocus: false };
		second = { autofocus: true };
	});
</script>

<!-- svelte-ignore a11y_autofocus -->
<input autofocus="" {...first} />
<input {...second} />
