<script lang="ts">
	let color = $state('red');
	let border = $state('1px solid red');
	let top = $state<string | undefined>('20px');
</script>

<button onclick={() => (color = 'blue')}>color</button>
<button onclick={() => (border = '2px solid red')}>border</button>
<button onclick={() => (top = undefined)}>top</button>

<!-- a changed shorthand must not reset the directives that overlap it -->
<div style:background={color} style:background-size="cover"></div>
<div style:border style:border-top-width|important="5px"></div>

<!-- a removed directive uncovers what it was overriding -->
<div style:padding="10px" style:padding-top={top}></div>
