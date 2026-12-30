<script lang="ts">
	let color = $state('red');
	let border = $state('1px solid red');
	let top = $state<string | undefined>('20px');
	let width = $state('100px');
</script>

<button onclick={() => (color = 'blue')}>color</button>
<button onclick={() => (border = '2px solid red')}>border</button>
<button onclick={() => (top = undefined)}>top</button>
<button onclick={() => (width = '200px')}>width</button>

<!-- a changed shorthand must not reset the directives that overlap it -->
<div style:background={color} style:background-size="cover"></div>
<div style:border style:border-top-width|important="5px"></div>

<!-- a removed directive uncovers what it was overriding -->
<div style:padding="10px" style:padding-top={top}></div>

<!-- `padding-inline` and `all` overlap `padding` too, though they share no property name with it -->
<div style:padding="10px" style:padding-inline="20px" style:padding-top={top}></div>
<div style:padding="10px" style:padding-top={top} style:all="unset"></div>

<!-- these do not overlap, so a size set by the user must survive -->
<div style:width style:block-size="60px"></div>
<div style:--width={width} style:inline-size="60px" style:all="unset"></div>
