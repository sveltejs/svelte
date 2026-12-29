/** @import { Scope } from '../phases/scope.js' */
/** @typedef {{ start: number; end: number }} Interval */

/**
 * Index template declarations once, rather than scanning every scope for each each block.
 * A depth-first numbering makes every scope's subtree a contiguous interval; declaration
 * positions for each name are sorted, so shadow checks only need a binary search.
 * @param {Map<any, Scope>} scopes
 */
export function create_scope_checker(scopes) {
	const candidates = new Set(scopes.values());
	/** @type {Map<Scope | null, Scope[]>} */
	const children = new Map([[null, []]]);

	for (const scope of candidates) {
		// Include intermediate ancestors even if they have no entry in the template map.
		for (
			let current = /** @type {Scope | null} */ (scope);
			current && !children.has(current);
			current = current.parent
		) {
			children.set(current, []);
		}
	}

	for (const scope of children.keys()) {
		if (scope) /** @type {Scope[]} */ (children.get(scope.parent)).push(scope);
	}

	/** @type {Map<Scope, Interval>} */
	const intervals = new Map();
	/** @type {Map<string, number[]>} */
	const declarations = new Map();
	let position = 0;

	// Explicit enter/leave entries avoid adding recursion proportional to template depth.
	const stack = /** @type {Scope[]} */ (children.get(null)).map((scope) => ({
		scope,
		leave: false
	}));
	while (stack.length > 0) {
		const { scope, leave } = /** @type {{ scope: Scope; leave: boolean }} */ (stack.pop());
		if (leave) {
			/** @type {Interval} */ (intervals.get(scope)).end = position;
			continue;
		}

		intervals.set(scope, { start: position, end: position });
		if (candidates.has(scope)) {
			for (const name of scope.declarations.keys()) {
				let positions = declarations.get(name);
				if (!positions) declarations.set(name, (positions = []));
				positions.push(position);
			}
		}
		position++;

		stack.push({ scope, leave: true });
		for (const child of /** @type {Scope[]} */ (children.get(scope))) {
			stack.push({ scope: child, leave: false });
		}
	}

	/**
	 * Whether `name` is declared inside `scope`, including `scope` itself when requested.
	 * @param {string} name
	 * @param {Scope} scope
	 * @param {boolean} include_self
	 */
	return (name, scope, include_self) => {
		const positions = declarations.get(name);
		if (!positions) return false;

		const { start, end } = /** @type {Interval} */ (intervals.get(scope));
		const minimum = start + (include_self ? 0 : 1);
		let low = 0;
		let high = positions.length;
		while (low < high) {
			const middle = (low + high) >>> 1;
			if (positions[middle] < minimum) low = middle + 1;
			else high = middle;
		}
		return low < positions.length && positions[low] < end;
	};
}
