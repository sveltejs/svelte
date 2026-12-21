<script lang="ts">
	let { getOther, getLater }: { getOther: () => number; getLater: () => number } = $props();

	$effect(() => {
		console.log('setup');

		return () => console.log(`teardown: other=${getOther()}, later=${getLater()}`);
	});
</script>

<p>child</p>
