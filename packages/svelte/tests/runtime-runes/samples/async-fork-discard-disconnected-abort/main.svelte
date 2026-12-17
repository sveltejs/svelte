<script lang="ts">
	import { fork, getAbortSignal } from 'svelte';

	let id = $state(0);
	const inner = $derived([id, getAbortSignal()] as const);
	const outer = $derived(id ? inner : null);

	function run() {
		const live = inner;
		let a: typeof inner;
		let b: typeof inner;
		const first = fork(() => {
			id = 1;
			a = outer!;
		});
		const second = fork(() => {
			id = 2;
			b = inner;
		});

		// Discarding the disconnected outer run must not abort the global or sibling run.
		first.discard();
		console.log([live, a!, b!].map(([, signal]) => signal.aborted));
		second.discard();
		console.log([live[1].aborted, b![1].aborted]);
	}
</script>

<button onclick={run}>discard</button>
