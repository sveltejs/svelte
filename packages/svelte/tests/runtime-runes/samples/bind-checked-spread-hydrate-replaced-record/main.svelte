<script lang="ts">
	let customer = $state({ active: true });
	let draft = $state<{ active?: boolean }>({});

	function action() {}
</script>

<input type="checkbox" {...{ name: 'active' }} bind:checked={customer.active} use:action />
<input type="checkbox" {...{ name: 'subscribed' }} bind:checked={draft.active} use:action />
<button onclick={() => (customer = { active: true })}>next customer</button>
<button onclick={() => (draft = { active: false })}>next draft</button>

<output>{customer.active} {draft.active}</output>
