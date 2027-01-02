/** @import { FlipParams, AnimationConfig } from './public.js' */
import { cubicOut } from '../easing/index.js';

/**
 * The flip function calculates the start and end position of an element and animates between them, translating the x and y values.
 * `flip` stands for [First, Last, Invert, Play](https://aerotwist.com/blog/flip-your-animations/).
 *
 * @param {Element} node
 * @param {{ from: DOMRect; to: DOMRect }} fromTo
 * @param {FlipParams} params
 * @returns {AnimationConfig}
 */
export function flip(node, { from, to }, params = {}) {
	var { delay = 0, duration = (d) => Math.sqrt(d) * 120, easing = cubicOut } = params;

	var style = getComputedStyle(node);

	// find the transform origin, expressed as a pair of values between 0 and 1
	var [ox, oy] = style.transformOrigin.split(' ').map(parseFloat);
	var width = /** @type {HTMLElement} */ (node).offsetWidth ?? node.clientWidth;
	var height = /** @type {HTMLElement} */ (node).offsetHeight ?? node.clientHeight;
	ox = width && ox ? ox / width : 0;
	oy = height && oy ? oy / height : 0;

	// calculate effect of ancestor transforms and zoom
	var zoom = get_zoom(node); // https://drafts.csswg.org/css-viewport/#effective-zoom
	var [a, b, c, d] = get_ancestor_matrix(node);
	var det = (a * d - b * c) * zoom;

	if (det === 0) {
		return { delay, duration: 0, easing };
	}

	// find the starting position of the transform origin
	var fx = from.left + from.width * ox;
	var fy = from.top + from.height * oy;

	// find the ending position of the transform origin
	var tx = to.left + to.width * ox;
	var ty = to.top + to.height * oy;

	// find the translation at the start of the animation
	var vx = fx - tx;
	var vy = fy - ty;
	var dx = (d * vx - c * vy) / det;
	var dy = (-b * vx + a * vy) / det;

	// find the relative scale at the start of the animation
	var dsx = from.width === to.width || to.width === 0 ? 1 : from.width / to.width;
	var dsy = from.height === to.height || to.height === 0 ? 1 : from.height / to.height;
	var has_scale = Math.abs(dsx - 1) > 1e-4 || Math.abs(dsy - 1) > 1e-4;

	var has_translate = Boolean(style.translate && style.translate !== 'none');
	var [base_tx = '0px', base_ty = '0px', base_tz] = has_translate
		? split_css_values(style.translate)
		: [];
	var tz = base_tz ? ` ${base_tz}` : '';

	var base_sx = 1;
	var base_sy = 1;
	var base_sz = '';

	if (has_scale && style.scale && style.scale !== 'none') {
		var scale_parts = style.scale.split(' ');
		base_sx = +scale_parts[0];
		base_sy = +(scale_parts[1] ?? scale_parts[0]);
		if (scale_parts[2] !== undefined) base_sz = ` ${scale_parts[2]}`;
	}

	var cx = 0;
	var cy = 0;

	// Individual scale also scales translations in `transform`. Compensate for
	// that displacement so resizing preserves the transformed starting position.
	if (has_scale && style.transform && style.transform !== 'none') {
		var matrix = new DOMMatrix(style.transform);
		cx = (1 - dsx) * base_sx * matrix.m41;
		cy = (1 - dsy) * base_sy * matrix.m42;

		if (style.rotate && style.rotate !== 'none') {
			var parts = style.rotate.split(' ');
			var rotate =
				parts.length === 1
					? `rotate(${parts[0]})`
					: parts.length === 2
						? `rotate${parts[0].toUpperCase()}(${parts[1]})`
						: `rotate3d(${parts.join(',')})`;
			var point = new DOMMatrix(rotate).transformPoint({ x: cx, y: cy });
			cx = point.x;
			cy = point.y;
		}
	}

	return {
		delay,
		duration: typeof duration === 'function' ? duration(Math.sqrt(dx * dx + dy * dy)) : duration,
		easing,
		css: (t, u) => {
			var x = u * (dx + cx);
			var y = u * (dy + cy);

			var translate = has_translate
				? `calc(${base_tx} + ${x}px) calc(${base_ty} + ${y}px)${tz}`
				: `${x}px ${y}px`;

			if (has_scale) {
				var sx = (t + u * dsx) * base_sx;
				var sy = (t + u * dsy) * base_sy;
				return `translate: ${translate}; scale: ${sx} ${sy}${base_sz};`;
			}

			return `translate: ${translate};`;
		}
	};
}

/**
 * Splits a space-separated CSS value list while preserving parenthesized functions like `calc(...)`.
 * @param {string} value
 */
function split_css_values(value) {
	var result = [];
	var depth = 0;
	var start = 0;

	for (var i = 0; i < value.length; i += 1) {
		var c = value[i];
		if (c === '(') depth += 1;
		else if (c === ')') depth -= 1;
		else if (c === ' ' && depth === 0) {
			if (i > start) result.push(value.slice(start, i));
			start = i + 1;
		}
	}

	if (start < value.length) result.push(value.slice(start));
	return result;
}

/**
 * Returns the cumulative 2x2 linear transform `[a, b, c, d]` of `element`'s ancestors
 * (in CSS `matrix(a, b, c, d, tx, ty)` order).
 * @param {Element} element
 * @returns {[number, number, number, number]}
 */
function get_ancestor_matrix(element) {
	var a = 1;
	var b = 0;
	var c = 0;
	var d = 1;
	var current = get_parent(element);

	while (current !== null) {
		var style = getComputedStyle(current);

		if (style.transform && style.transform !== 'none') {
			var parts = style.transform.slice(style.transform.indexOf('(') + 1, -1).split(',');
			var t0 = 1;
			var t1 = 0;
			var t2 = 0;
			var t3 = 1;

			if (parts.length === 16) {
				t0 = +parts[0];
				t1 = +parts[1];
				t2 = +parts[4];
				t3 = +parts[5];
			} else if (parts.length === 6) {
				t0 = +parts[0];
				t1 = +parts[1];
				t2 = +parts[2];
				t3 = +parts[3];
			}

			var na = t0 * a + t2 * b;
			var nb = t1 * a + t3 * b;
			var nc = t0 * c + t2 * d;
			var nd = t1 * c + t3 * d;
			a = na;
			b = nb;
			c = nc;
			d = nd;
		}

		if (style.scale && style.scale !== 'none') {
			var scale_parts = style.scale.split(' ');
			var sx = +scale_parts[0];
			var sy = +(scale_parts[1] ?? scale_parts[0]);
			a *= sx;
			c *= sx;
			b *= sy;
			d *= sy;
		}

		if (style.rotate && style.rotate !== 'none' && !style.rotate.includes(' ')) {
			var angle = parseFloat(style.rotate);
			var rad = style.rotate.endsWith('deg')
				? (angle * Math.PI) / 180
				: style.rotate.endsWith('grad')
					? (angle * Math.PI) / 200
					: style.rotate.endsWith('turn')
						? angle * Math.PI * 2
						: angle;
			var cos = Math.cos(rad);
			var sin = Math.sin(rad);
			var ra = cos * a - sin * b;
			var rb = sin * a + cos * b;
			var rc = cos * c - sin * d;
			var rd = sin * c + cos * d;
			a = ra;
			b = rb;
			c = rc;
			d = rd;
		}

		current = get_parent(current);
	}

	return [a, b, c, d];
}

/**
 * @param {Element} element
 */
function get_zoom(element) {
	if ('currentCSSZoom' in element) {
		return /** @type {number} */ (element.currentCSSZoom);
	}

	/** @type {Element | null} */
	var current = element;
	var zoom = 1;

	while (current !== null) {
		zoom *= +getComputedStyle(current).zoom || 1;
		current = get_parent(current);
	}

	return zoom;
}

/** @type {(() => HTMLSlotElement | null) | undefined} */
var assigned_slot_getter;
/** @type {(() => Element | null) | undefined} */
var parent_element_getter;
/** @type {(() => Node | null) | undefined} */
var parent_node_getter;
/** @type {(() => Element) | undefined} */
var shadow_host_getter;

/**
 * @param {Element} element
 * @returns {Element | null}
 */
function get_parent(element) {
	// Initialize lazily so importing svelte/animate does not require a DOM.
	assigned_slot_getter ??= /** @type {() => HTMLSlotElement | null} */ (
		Object.getOwnPropertyDescriptor(Element.prototype, 'assignedSlot')?.get
	);
	parent_element_getter ??= /** @type {() => Element | null} */ (
		Object.getOwnPropertyDescriptor(Node.prototype, 'parentElement')?.get
	);

	// Named form controls can shadow traversal properties on the element itself.
	var slot = assigned_slot_getter.call(element);
	if (slot !== null) return slot;

	var parent = parent_element_getter.call(element);
	if (parent !== null) return parent;

	parent_node_getter ??= /** @type {() => Node | null} */ (
		Object.getOwnPropertyDescriptor(Node.prototype, 'parentNode')?.get
	);
	var root = parent_node_getter.call(element);

	if (root?.nodeType === 11 && 'host' in root) {
		// The native getter validates that this is a ShadowRoot, including across realms.
		shadow_host_getter ??= /** @type {() => Element} */ (
			Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'host')?.get
		);
		return shadow_host_getter.call(root);
	}

	// Documents (which can have a named `host` form) and ordinary fragments end the walk.
	return null;
}
