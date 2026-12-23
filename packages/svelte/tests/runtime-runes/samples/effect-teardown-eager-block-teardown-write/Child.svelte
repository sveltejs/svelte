<script lang="ts">
	let {
		name,
		getOther,
		setOther
	}: { name: string; getOther: () => number; setOther?: (value: number) => void } = $props();

	$effect(() => {
		return () => {
			console.log(`${name} teardown: other=${getOther()}`);
			setOther?.(5);
		};
	});
</script>

<p>{name}</p>
