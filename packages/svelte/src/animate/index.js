/** @import { FlipParams, AnimationConfig } from './public.js' */
import { cubicOut } from '../easing/index.js';
import { NAMESPACE_SVG } from '../constants.js';
import { queue_micro_task } from '../internal/client/dom/task.js';

// All FLIPs in a batch measure before their first animation frame.
/** @type {WeakMap<Element, { x: number, y: number }> | undefined} */
let svg_moves;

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
	var transform = style.transform === 'none' ? '' : style.transform;
	var [ox, oy] = style.transformOrigin.split(' ').map(parseFloat);
	ox /= node.clientWidth;
	oy /= node.clientHeight;

	// calculate effect of parent transforms and zoom
	var zoom = get_zoom(node); // https://drafts.csswg.org/css-viewport/#effective-zoom
	var sx = node.clientWidth / to.width / zoom;
	var sy = node.clientHeight / to.height / zoom;

	// find the starting position of the transform origin
	var fx = from.left + from.width * ox;
	var fy = from.top + from.height * oy;

	// find the ending position of the transform origin
	var tx = to.left + to.width * ox;
	var ty = to.top + to.height * oy;

	// find the translation at the start of the transform
	var dx = (fx - tx) * sx;
	var dy = (fy - ty) * sy;

	// find the relative scale at the start of the transform
	var dsx = from.width / to.width;
	var dsy = from.height / to.height;

	// SVG graphics without a CSS layout box still have a screen-space bounding rect.
	// For translation-only animations, convert the viewport delta into the local
	// coordinate system instead of dividing by zero-sized client dimensions.
	/** @type {string[] | undefined} */
	var translate;
	/** @type {(() => void) | undefined} */
	var adjust;
	var distance;
	var graphics = /** @type {SVGGraphicsElement} */ (node);
	if (
		node.namespaceURI === NAMESPACE_SVG &&
		node.localName !== 'svg' &&
		(node.localName === 'text' || (node.clientWidth === 0 && node.clientHeight === 0)) &&
		typeof graphics.getScreenCTM === 'function' &&
		same_extent(from.left, from.right, from.width, to.left, to.right, to.width) &&
		same_extent(from.top, from.bottom, from.height, to.top, to.bottom, to.height) &&
		!has_projective_transform(node, style)
	) {
		// Compose with running transitions and preserve the full precision of SVG
		// transforms instead of copying a computed matrix into each keyframe.
		var parent = /** @type {SVGGraphicsElement | null} */ (node.parentElement);
		var base = style.translate === 'none' ? [] : style.translate.split(' ');
		var use_translate =
			typeof parent?.getScreenCTM === 'function' &&
			base.length <= 2 &&
			base.every((value) => /^-?[\d.]+(?:px|%)$/.test(value));
		const matrix = use_translate && parent ? parent.getScreenCTM() : graphics.getScreenCTM();
		if (matrix && matrix.is2D !== false) {
			var ad = matrix.a * matrix.d;
			var bc = matrix.b * matrix.c;
			var det = ad - bc;
			if (Number.isFinite(det) && Math.abs(det) > Number.EPSILON * (Math.abs(ad) + Math.abs(bc))) {
				var x = from.left - to.left;
				var y = from.top - to.top;
				var svg_dx = (matrix.d * x - matrix.c * y) / det;
				var svg_dy = (matrix.a * y - matrix.b * x) / det;
				if (Number.isFinite(svg_dx) && Number.isFinite(svg_dy)) {
					if (use_translate) translate = base;
					distance = Math.sqrt(x * x + y * y);
					dx = svg_dx;
					dy = svg_dy;
					dsx = dsy = 1;

					if (!svg_moves) {
						svg_moves = new WeakMap();
						// flushSync drains Svelte tasks before another update can reuse these moves.
						queue_micro_task(() => {
							svg_moves = undefined;
						});
					}
					var moves = svg_moves;
					moves.set(node, { x, y });
					// Resolve at the first keyframe so a child can measure before its parent.
					adjust = () => {
						for (var ancestor = node.parentElement; ancestor; ancestor = ancestor.parentElement) {
							var move = moves.get(ancestor);
							if (move) {
								dx -= (matrix.d * move.x - matrix.c * move.y) / det;
								dy -= (matrix.a * move.y - matrix.b * move.x) / det;
								break;
							}
						}
					};
				}
			}
		}
	}

	return {
		delay,
		duration:
			typeof duration === 'function'
				? duration(distance ?? Math.sqrt(dx * dx + dy * dy))
				: duration,
		easing,
		css: (t, u) => {
			if (adjust) {
				adjust();
				adjust = undefined;
			}
			var x = u * dx;
			var y = u * dy;
			if (translate) {
				var left = translate[0] ? `calc(${translate[0]} + ${x}px)` : `${x}px`;
				var top = translate[1] ? `calc(${translate[1]} + ${y}px)` : `${y}px`;
				return `translate: ${left} ${top};`;
			}
			var sx = t + u * dsx;
			var sy = t + u * dsy;

			return `transform: ${transform} translate(${x}px, ${y}px) scale(${sx}, ${sy});`;
		}
	};
}

/**
 * @param {number} a_start
 * @param {number} a_end
 * @param {number} a_size
 * @param {number} b_start
 * @param {number} b_end
 * @param {number} b_size
 */
function same_extent(a_start, a_end, a_size, b_start, b_end, b_size) {
	if (a_size === 0 && b_size === 0) return true;
	if (!(a_size > 0 && b_size > 0 && Number.isFinite(a_size) && Number.isFinite(b_size))) {
		return false;
	}

	// Bounding rects may be derived from single-precision edge coordinates.
	// Cap that allowance so large coordinates cannot disguise a genuine resize.
	var magnitude = Math.max(
		Math.abs(a_start),
		Math.abs(a_end),
		Math.abs(b_start),
		Math.abs(b_end),
		a_size,
		b_size
	);
	// Edges can also be rounded before subtracting an offset viewBox origin.
	var tolerance = Math.min(
		Math.max(0.01, magnitude * 2 ** -22),
		0.25,
		Math.min(a_size, b_size) / 1024
	);

	return Math.abs(a_size - b_size) <= tolerance;
}

/**
 * A screen CTM may flatten a projected 3D transform to an SVG affine matrix.
 * Do not use that approximation for FLIP's translation.
 * @param {Element} node
 * @param {CSSStyleDeclaration} style
 */
function has_projective_transform(node, style) {
	/** @type {Element | null} */
	var current = node;

	while (current !== null) {
		if (style.perspective && style.perspective !== 'none') return true;
		if (style.transform.startsWith('matrix3d(')) return true;

		current =
			current.assignedSlot ??
			current.parentElement ??
			/** @type {ShadowRoot} */ (current.getRootNode()).host ??
			null;
		if (current !== null) style = getComputedStyle(current);
	}

	return false;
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
		zoom *= +getComputedStyle(current).zoom;
		current = /** @type {Element | null} */ (current.parentElement);
	}

	return zoom;
}
