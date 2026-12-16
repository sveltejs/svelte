<script lang="ts">
	let object = $state<{ x?: number; y?: number }>({});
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
	<p>{count} {Object.hasOwn(object, 'toString')} {JSON.stringify(Object.keys(object).sort())}</p>
</output>

<button
	onclick={() => {
		pending = true;
		object.x = 1;
		object.y = 2;
		object.toString = () => 'own';
		key = 'xy';
	}}>add</button
>
<button onclick={() => count++}>increment</button>
<button onclick={() => deferred.shift()?.()}>resolve</button>
