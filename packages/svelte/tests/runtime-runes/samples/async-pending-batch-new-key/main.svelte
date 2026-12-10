<script lang="ts">
	let object = $state<Record<string, number>>({});
	let count = $state(0);
	let key = $state('');
	let pending = false;

	const deferred: Array<() => void> = [];

	function delay(value: string) {
		if (!pending) return value;
		return new Promise<string>((resolve) => deferred.push(() => resolve(value)));
	}

	// check `y` beforehand so its source starts out as UNINITIALIZED
	$effect(() => {
		void ('y' in object);
	});
</script>

<output>
	<p>{await delay(key)}</p>
	<p>{count} {JSON.stringify(Object.keys(object))}</p>
</output>

<button
	onclick={() => {
		pending = true;
		object.x = 1;
		object.y = 2;
		key = 'xy';
	}}>add</button
>
<button onclick={() => count++}>increment</button>
<button onclick={() => deferred.shift()?.()}>resolve</button>
