<script lang="ts">
	import Child from './Child.svelte';

	let page = $state(-1);
	const requests = [Promise.withResolvers<string>(), Promise.withResolvers<string>()];
	const settings = Promise.withResolvers<void>();

	function setup() {
		let read = false;
		return {
			get then() {
				if (read) throw new Error('then was read twice');
				read = true;
				return Object.assign(settings.promise.then.bind(settings.promise), { bind: undefined });
			}
		};
	}
</script>

<button onclick={() => page = 0}>show</button>
<button onclick={() => page = 1}>next</button>
<button onclick={() => requests[0].resolve('A')}>A</button>
<button onclick={() => requests[1].resolve('B')}>B</button>
<button onclick={() => settings.resolve()}>finish setup</button>

{#if page >= 0}
	<Child {page} {requests} {setup} />
{/if}
<output>{$effect.pending()}</output>
