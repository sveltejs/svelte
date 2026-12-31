<script lang="ts">
	import Child from './Child.svelte';

	let a = $state(1);
	let calls = 0;
	let recorded = $state<number[]>([]);

	const holder = {
		get spread() {
			calls++;
			return { count: a };
		}
	};
</script>

<Child {...holder.spread} />
<button class="bump" onclick={() => a++}>bump</button>
<button class="log" onclick={() => (recorded = [...recorded, calls])}>log</button>
<p>{a} | [{recorded.join(',')}] | now: {calls}</p>
