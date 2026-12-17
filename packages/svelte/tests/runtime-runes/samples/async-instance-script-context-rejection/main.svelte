<script lang="ts">
	import { getContext, setContext } from 'svelte';

	setContext('key', 'ok');
	const reason = new Error('rejected');
	let result = '';

	try {
		try {
			await Promise.reject(reason);
		} finally {
			result += `finally: ${getContext('key')}`;
		}
	} catch (error) {
		if (error !== reason) throw error;
		result += `, catch: ${getContext('key')}`;
	}
</script>

<output>{result}</output>
