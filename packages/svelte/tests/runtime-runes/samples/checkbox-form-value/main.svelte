<script lang="ts">
	let step = $state(0);
	let checked = $state(true);
	let value = $state<string | null>('yes');
</script>

<form>
	<input type="checkbox" name="field" bind:checked value={undefined} />
	<input type="checkbox" name="field" bind:checked {value} />
	<input type="checkbox" name="field" checked {...{ value }} />
	<input type="radio" name="field" checked {value} />
	<input type="checkbox" name="default" checked {...{ defaultValue: 'fallback', value: undefined, title: String(step) }} />
	<input name="dynamic" checked value={step === 0 ? 'on' : undefined} type={step === 0 ? 'hidden' : 'checkbox'} />
	<input name="returning" checked value={step === 0 ? 'old' : undefined} type={step === 1 ? 'text' : 'checkbox'} />
</form>

<form>
	<input name="reset" checked value={step === 0 ? 'old' : undefined} type={step === 0 ? 'checkbox' : 'text'} />
	<input name="hidden" value={step === 0 ? 'old' : undefined} type={step === 1 ? 'text' : 'hidden'} />
</form>

<button onclick={() => (value = null)}>clear</button>
<button onclick={() => (value = '')}>set empty</button>
<button onclick={() => step++}>change type</button>
