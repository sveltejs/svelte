<script lang="ts">
	let {
		name,
		getOther,
		getLast
	}: { name: string; getOther: () => number; getLast: () => number } = $props();

	$effect(() => {
		return () => console.log(`${name}: other=${getOther()}, last=${getLast()}`);
	});
</script>

<p>{name}</p>
