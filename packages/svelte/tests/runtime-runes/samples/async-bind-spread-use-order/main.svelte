<script lang="ts">
	let checked = $state(false);
	let log = $state<string[]>([]);

	function observe_before(el: HTMLInputElement) {
		const handler = () => log.push(`before:${checked}`);
		el.addEventListener('change', handler);
		return { destroy: () => el.removeEventListener('change', handler) };
	}

	function observe_after(el: HTMLInputElement) {
		const handler = () => log.push(`after:${checked}`);
		el.addEventListener('change', handler);
		return { destroy: () => el.removeEventListener('change', handler) };
	}

	const attrs = await Promise.resolve({ title: 'x' });
</script>

<input type="checkbox" {...attrs} use:observe_before bind:checked use:observe_after />
<output>{checked} {log.join(',')}</output>
