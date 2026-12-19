<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let q = $state('');

	function search(value: string, signal: AbortSignal) {
		return new Promise<string>((resolve, reject) => {
			Promise.resolve()
				.then(() => Promise.resolve())
				.then(() => resolve(value));
			signal.addEventListener('abort', () => reject(signal.reason));
		});
	}
</script>

<input
	bind:value={q}
	oninput={async () => {
		await Promise.resolve();
		q = q.toUpperCase();
	}}
/>
<p>{await search(q, getAbortSignal())}</p>
