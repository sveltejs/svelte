import { test } from '../../test';

export default test({
	compileOptions: {
		cssHash: () => 'scoped'
	},
	html: `
		<h1 style="animation: scoped-rainbow 2s linear infinite">Hello World!</h1>
		<p style="--label: 'animation: rainbow'; animation-name: other, scoped-rainbow!important"></p>
		<div style="animation: 1s scoped-rainbow, 2s ease scoped-linear;"></div>
		<aside style="--part: 0s; animation: 1s steps(2)scoped-rainbow, 2s var(--part, ease) linear spin"></aside>
		<em style="animation-name: spin\\2d rainbow, 'scoped-rainbow', 'scoped-linear'"></em>
		<small style="--parts: spin, 2s; animation: 1s ease var(--parts) linear spin"></small>
		<span style="animation: 1s ease calc(2s) scoped-linear infinite"></span>
		<b style="animation: 1s steps\\(2\\) linear infinite, 1s scoped-\\32  linear infinite"></b>
		<i style="--icon: url(data:,];animation:rainbow;[); animation: scoped-rainbow.5s infinite"></i>
		<u style="animation: calc(1s /* 60/s */) infinite spin, calc(2 /* count */) scoped-infinite 1s, 2s 2-1s scoped-infinite"></u>
		<sub style="animation: 1s calc((2)) scoped-infinite, 2s calc(4s / (1s + 1s)) scoped-infinite"></sub>
		<sup style="animation: calc((1s + 2s) / 3) infinite spin, 1s var(--curve, ease) linear infinite"></sup>
		<kbd style="animation-name: scoped-linear; animation-timing-function: var(--curve, ease);"></kbd>
		<strong style="animation-name: 'scoped-a  b', 'scoped-in  out', scoped-plain, none, 'scoped-none'"></strong>
		<mark title="test" style='animation-name: "scoped-in  out";'></mark>
		<section class="scoped" style="animation-name: scoped-rainbow;"></section>
		<select title="pick" style="animation-name: scoped-rainbow;">
			<option style="animation-name: scoped-rainbow;">One</option>
		</select>
	`
});
