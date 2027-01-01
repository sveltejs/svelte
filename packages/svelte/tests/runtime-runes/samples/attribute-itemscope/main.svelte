<script lang="ts">
	let on = $state(false);
</script>

<button onclick={() => on = !on}>toggle</button>
<div itemscope={on}></div>
<svelte:element this={'div'} {...(on ? {} : { itemScope: true })} />
<custom-element itemScope={on}></custom-element>
<custom-element {...{ itemScope: !on }}></custom-element>
