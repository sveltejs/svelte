<script lang="ts">
	let count = $state(0);

	$effect(() => {
		if (count > 0) throw new Error('oops');
	});
</script>

<button onclick={() => count++}>throw</button>
