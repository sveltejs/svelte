/** @import { AST, Binding } from '#compiler' */
/** @import { Context } from '../types.js' */
import * as b from '#compiler/builders';

/**
 * @param {AST.Fragment} node
 * @param {Context} context
 */
export function Fragment(node, context) {
	const state = { ...context.state, fragment: node };
	if (!state.options.experimental.async) return context.next(state);

	// Declarations are hoisted above the rest of the fragment. Determine their
	// blockers before visiting nested fragments, even ones earlier in the markup.
	const tags = node.nodes.filter((n) => n.type === 'DeclarationTag' || n.type === 'ConstTag');
	if (tags.length === 0) return context.next(state);
	for (const tag of tags) context.visit(tag, state);

	// With explicit writes, the declared bindings alone don't tell us which
	// values a later tag may read. Preserve source order in that case.
	const ordered = tags.some((tag) => tag.metadata.expression.has_assignment);
	let previous;

	/** @type {Map<Binding, Binding[]>} */
	const forward = new Map();
	for (const tag of tags) {
		const { expression } = tag.metadata;
		const bindings = tag.declaration.declarations.flatMap((d) => state.scope.get_bindings(d));

		// A closure or derived can refer to a later declaration. Wait for it
		// when using the closure, not when creating it (its run doesn't exist yet).
		for (const ref of expression.references) {
			for (const dep of forward.get(ref) ?? []) expression.references.add(dep);
		}
		const later = [...expression.references].filter(
			(ref) => ref.scope === state.scope && (ref.node.start ?? -1) >= tag.end
		);
		if (later.length) {
			for (const binding of bindings) forward.set(binding, later);
		}

		// Cache blockers before assigning our own, so declarators within a tag
		// can read each other without waiting on themselves.
		if (ordered && previous) expression.add_blocker(previous);
		const has_blockers = expression.has_blockers();
		if (!expression.has_await && !has_blockers) continue;

		const id = (tag.metadata.promises_id = state.analysis.root.unique('promises'));
		// The assignment follows a wait thunk only if this tag has dependencies.
		previous = b.member(id, b.literal(has_blockers ? 1 : 0), true);
		for (const binding of bindings) binding.blocker = previous;
	}

	for (const child of node.nodes) {
		if (child.type !== 'DeclarationTag' && child.type !== 'ConstTag') context.visit(child, state);
	}
}
