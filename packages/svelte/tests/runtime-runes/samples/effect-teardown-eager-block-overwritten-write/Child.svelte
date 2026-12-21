<script lang="ts">
	let { getOther }: { getOther: () => number } = $props();

	$effect(() => {
		return () => console.log(`teardown: other=${getOther()}`);
	});
</script>

<p>child</p>
