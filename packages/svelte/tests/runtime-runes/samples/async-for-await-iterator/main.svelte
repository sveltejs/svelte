<script lang="ts">
	import { getContext, setContext } from 'svelte';

	setContext('key', 'ok');
	let result = '';

	function* values() {
		try {
			yield getContext('key');
			yield getContext('key');
		} finally {
			result += `closed:${getContext('key')} `;
		} 
	}

	const item = {
		get then() {
			const value = getContext<string>('key');
			return (resolve: (value: string) => void) => resolve(value);
		}
	};

	for await (const value of values()) {
		result += `${value} `;
		if (result === 'ok ok ') break;
	}

	for await (const value of [item, item]) {
		result += value;
	}
</script>

<output>{result}</output>
