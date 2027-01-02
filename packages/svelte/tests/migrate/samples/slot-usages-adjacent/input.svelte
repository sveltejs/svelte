<Component><div slot="a">1</div><div slot="b">2</div></Component>

<Component><svelte:fragment slot="a">1</svelte:fragment><svelte:fragment slot="b">2</svelte:fragment></Component>

<Component><div slot="a">1</div><svelte:fragment slot="b">2</svelte:fragment></Component>

<Component><svelte:fragment slot="a">1</svelte:fragment><div slot="b">2</div><div slot="c">3</div></Component>

<Component><slot slot="a"/><div slot="b">2</div></Component>

<Component><slot slot="a">1</slot><svelte:fragment slot="b">2</svelte:fragment></Component>
