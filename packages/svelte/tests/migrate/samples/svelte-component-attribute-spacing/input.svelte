<svelte:component let:x this="{Component}"foo />
<svelte:component let:x="{x}"this="{Component}"foo />
<svelte:component this="{Component}"let:x foo />
<svelte:component this={Component} let:x foo />
<svelte:component let:x foo this="{Component}"bar />
