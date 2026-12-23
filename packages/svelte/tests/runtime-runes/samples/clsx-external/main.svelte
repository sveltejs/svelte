<script lang="ts">
	let active = $state(false);
</script>

<button class={['item', { active }]} onclick={() => active = !active}>toggle</button>
<p {...(active ? { class: { active } } : {})}></p>
<span {...{ class: active ? 'active' : undefined }}></span>
