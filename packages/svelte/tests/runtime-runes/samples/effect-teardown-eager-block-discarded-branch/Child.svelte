<script lang="ts">
	let { getOther }: { getOther: () => number } = $props();

	$effect.pre(() => {
		console.log('setup');

		return () => console.log(`teardown: other=${getOther()}`);
	});
</script>
