<script lang="ts">
	let { load, n }: { load: (n: number) => Promise<string>; n: number } = $props();
	let result = $derived(await load(n));
</script>

<p>{n}|{result}</p>
