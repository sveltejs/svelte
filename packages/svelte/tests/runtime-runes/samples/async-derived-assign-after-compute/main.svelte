<script lang="ts">
	let n = $state(0);
	let reads = $state(0);
	let d = $derived(await Promise.resolve(n));
	const gate = Promise.withResolvers<void>();
</script>

<button onclick={() => n++}>compute</button>
<button onclick={() => d = 99}>override</button>
<button onclick={() => reads++}>read</button>
<button onclick={() => gate.resolve()}>resolve</button>

{await (n && gate.promise) || ''}
<output>{reads}:{d}</output>
