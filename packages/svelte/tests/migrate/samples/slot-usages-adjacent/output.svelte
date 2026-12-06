<Component>{#snippet a()}
		<div >1</div>
	{/snippet}{#snippet b()}
		<div >2</div>
	{/snippet}</Component>

<Component>{#snippet a()}
		1
	{/snippet}{#snippet b()}
		2
	{/snippet}</Component>

<Component>{#snippet a()}
		<div >1</div>
	{/snippet}{#snippet b()}
		2
	{/snippet}</Component>

<Component>{#snippet a()}
		1
	{/snippet}{#snippet b()}
		<div >2</div>
	{/snippet}{#snippet c()}
		<div >3</div>
	{/snippet}</Component>
