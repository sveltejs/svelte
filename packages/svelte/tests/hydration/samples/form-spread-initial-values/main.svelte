<script>
	let bound = $state('bound');
	let edited = $state('bound');
	let checked = $state();
	let value = $state();
</script>

<form>
	<input {...{ value: undefined, defaultValue: 'hello' }} title={edited} />
	<svelte:element this="input" type="checkbox" {...{ checked: undefined, defaultChecked: true }} />
	<input type="checkbox" {...{ checked: false, defaultChecked: true }} bind:checked />
	<input {...{ value: 'current', defaultValue: 'reset' }} bind:value />
	<input {...{ VALUE: 'first', defaultValue: 'last' }} />
	<svelte:element this="input" {...{ VALUE: 'first', defaultValue: 'last' }} />
	<svelte:element this="textarea" name="note">Hello World</svelte:element>
	<textarea defaultValue="hello" data-flag></textarea>
	<textarea {...{ value: null, defaultValue: 'hello' }}></textarea>
	<svelte:element this="textarea" value={null} defaultValue="hello" />
	<textarea {...{ defaultValue: 'hello' }}>children</textarea>
	<svelte:element this="textarea" defaultValue="hello">children</svelte:element>
	<textarea bind:value={bound} {...{ value: 'spread', defaultValue: undefined }}></textarea>
	<textarea bind:value={edited} {...{ value: 'spread' }}></textarea>
	<textarea VALUE="current" defaultValue="reset"></textarea>
	<svelte:element this="textarea" {...{ value: 'current', DEFAULTVALUE: 'reset' }} />
</form>
<output>{bound} {edited}</output>
<svelte:element this="textarea">{#if bound}shown{/if}</svelte:element>
<svelte:element this="my-field" defaultValue="hello" defaultChecked={false} />
