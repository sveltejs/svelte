<script lang="ts">
	let { getLater }: { getLater: () => number } = $props();

	$effect(() => {
		console.log('setup');

		return () => console.log(`teardown: later=${getLater()}`);
	});
</script>

<p>child</p>
