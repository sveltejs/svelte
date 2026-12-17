<script lang="ts">
	let bar = $state<boolean | undefined>(false);
</script>

<div class={['foo bar', { bar: false }]}></div>
<div class={['foo bar', { bar: undefined }]}></div>
<div class={['bar', { bar: false }]}></div>
<div {...{ class: ['bar', { bar: false }] }}></div>
<div class={['bar barn', { 'foo bar': true }, [{ 'bar foo': false }], 'bar']}></div>

<button {...{ class: ['foo bar', { bar }] }} onclick={() => bar = undefined}>reset</button>
