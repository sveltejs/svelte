<script lang="ts">
	let user = $state<{ name: string } | null>(null);
	let step = $state(0);
	let count = $state(0);

	function wait(value: string) {
		console.log(value);
		return new Promise(() => {});
	}
</script>

<button onclick={() => { user = { name: 'Alice' }; step = 1; }}>login</button>
<button onclick={() => (step = 2)}>show</button>
<button onclick={() => count++}>edit</button>

{#if user}{await wait('A')}{/if}
{#if step === 2 && user}{await wait(user.name + count)}{/if}
