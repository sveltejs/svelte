<script>
	class Product {
		name = 'apple';

		toJSON() {
			return { name: this.name.toUpperCase() };
		}
	}

	function group(rows) {
		return Object.assign(Object.create(null), { a: [...rows] });
	}

	const orders = $state([{ product: new Product() }]);
	const matches = $state([...'one two one'.matchAll(/\w+/g)]);
	const item = $state({ n: 1 });
	const rows = $state([{ selected: new Set([item]) }]);
	const pages = $state([{ links: new Map([['docs', new URL('https://svelte.dev/docs')]]) }]);

	const products = $state.snapshot(group(orders));
	const search = $state.snapshot({ matches, grouped: group(matches) });
	const selection = $state.snapshot({ rows, grouped: group(rows) });
	const links = $state.snapshot(group(pages));

	item.n = 2;
</script>

<p>{products.a[0].product.name}</p>
<p>{search.grouped.a[2].index}</p>
<p>{[...selection.grouped.a[0].selected][0].n}</p>
<p>{links.a[0].links.get('docs').pathname}</p>
