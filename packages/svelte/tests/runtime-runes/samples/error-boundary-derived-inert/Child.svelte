<script lang="ts">
	let { n, assigned }: { n: number; assigned: boolean } = $props();

	let a = $derived.by(() => {
		if (n > 0) throw new Error('boom');
		return n;
	});

	let b = $derived(a + 1);
	if (assigned) b += 10;
	let c = $derived(b + 1);
	let x = $derived(a * 2);
	let y = $derived(x * 2);
</script>

{c} {y} {c + y}