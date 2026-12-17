<script lang="ts">
	import { getContext, setContext } from 'svelte';

	setContext('key', 'ok');
	let result = '';

	for await (const value of [Promise.resolve(1), 2]) {
		result += `${value}:${getContext('key')} `;
	}

	async function* values() {
		try {
			yield {};
			yield { value: 'end' };
		} finally {
			await 0;
			result += 'closed ';
		}
	}

	try {
		result += getContext(await 'key') + ' ';
		outer: for await (const { value = getContext('key') } of values()) {
			result += `${value}:${getContext(await 'key')} `;
			if (value !== 'end') continue outer;
			break;
		}
		result += getContext('key');

		for await (const value of [Promise.reject('rejected')]) {
			result += value;
		}
	} catch (error) {
		result += ` ${error}:${getContext('key')}`;
	}

	let last = $state(0);
	for await (last of [3, 4]) {}
</script>

<output>{result} {last}</output>
