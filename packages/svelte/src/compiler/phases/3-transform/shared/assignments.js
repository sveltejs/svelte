/** @import { AssignmentExpression, AssignmentOperator, Expression, ForInStatement, ForOfStatement, LogicalOperator, MemberExpression, Node, Pattern, PrivateIdentifier, Statement } from 'estree' */
/** @import { Context as ClientContext } from '../client/types.js' */
/** @import { Context as ServerContext } from '../server/types.js' */
import { walk } from 'zimmerframe';
import { should_proxy } from '../../scope.js';
import {
	build_assignment_value,
	extract_identifiers,
	extract_paths_in_order,
	has_await_expression,
	is_expression_async,
	unwrap_pattern
} from '../../../utils/ast.js';
import * as b from '#compiler/builders';
import { async_arrow } from './transform-async.js';
import { ignore_map } from '../../../state.js';

/**
 * @param {MemberExpression} left
 * @param {PrivateIdentifier} key
 * @param {Expression} value
 * @param {ClientContext | ServerContext} context
 */
export function assign_state_field(left, key, value, context) {
	const assignment = b.assignment('=', b.member(b.this, key), value);

	// An empty [key] field can shadow the generated accessor. Leave the key at
	// its original evaluation site and remove the own property on initialization.
	if (
		left.property.type !== 'PrivateIdentifier' &&
		context.state.state_fields?.has_computed_declaration
	) {
		return b.sequence([assignment, b.unary('delete', left)]);
	}

	return assignment;
}

/**
 * Visit the receiver without turning the private field itself into a read.
 * @param {MemberExpression} node
 * @param {ClientContext | ServerContext} context
 */
export function visit_private_field(node, context) {
	return { ...node, object: /** @type {Expression} */ (context.visit(node.object)) };
}

/**
 * @param {AssignmentOperator} operator
 * @param {MemberExpression} left
 * @param {Expression} right
 * @param {ClientContext | ServerContext} context
 * @param {boolean} proxy
 */
export function visit_private_assignment(operator, left, right, context, proxy = false) {
	const field = visit_private_field(left, context);
	const value = /** @type {Expression} */ (context.visit(right));
	const server = context.state.options.generate === 'server';
	const logical = operator === '||=' || operator === '&&=' || operator === '??=';
	const wrap = proxy && (operator === '=' || logical) && should_proxy(value, context.state.scope);

	/**
	 * @param {MemberExpression} target
	 * @param {Expression} value
	 */
	function write(target, value) {
		if (server) return b.call(target, value);
		return b.call('$.set', target, wrap ? b.call('$.proxy', value) : value);
	}

	if (operator === '=') return write(field, value);

	if (field.object.type === 'ThisExpression' || field.object.type === 'Identifier') {
		const read = server ? b.call(field) : b.call('$.get', field);
		return logical
			? b.logical(/** @type {LogicalOperator} */ (operator.slice(0, -1)), read, write(field, value))
			: write(field, build_assignment_value(operator, read, value));
	}

	// Evaluate a complex receiver just once. Keep the native compound assignment
	// so the RHS can still short-circuit, await or yield in the enclosing scope.
	const source = b.member(b.this, 'source');
	const target = b.object([
		b.prop('init', b.id('source'), field),
		b.get('value', [b.return(server ? b.call(source) : b.call('$.get', source))]),
		b.set('value', [
			b.stmt(server ? b.call(source, b.id('$$value')) : b.call('$.set', source, b.id('$$value')))
		])
	]);
	return b.assignment(operator, b.member(target, 'value'), wrap ? b.call('$.proxy', value) : value);
}

/**
 * @template {ClientContext | ServerContext} Context
 * @param {AssignmentExpression} node
 * @param {Context} context
 * @param {(operator: AssignmentOperator, left: Pattern, right: Expression, context: Context) => Expression | null} build_assignment
 * @returns
 */
export function visit_assignment_expression(node, context, build_assignment) {
	if (
		node.left.type === 'ArrayPattern' ||
		node.left.type === 'ObjectPattern' ||
		node.left.type === 'RestElement'
	) {
		const value = /** @type {Expression} */ (context.visit(node.right));

		// A computed key can yield. Keep the pattern in the generator rather
		// than moving it into the arrow function used for temporaries below.
		if (
			context.path.some((n) => 'generator' in n && n.generator) &&
			unwrap_pattern(node.left).every((n) => n.type === 'Identifier')
		) {
			const pattern = with_setters(node.left, context);
			return b.assignment('=', /** @type {Pattern} */ (context.visit(pattern)), value);
		}

		const should_cache =
			value.type !== 'Identifier' || context.state.scope.get(value.name)?.reassigned;
		const rhs = should_cache ? b.id('$$value') : value;

		let changed = false;

		const paths = extract_paths_in_order(node.left, rhs, context.state.scope);
		const needs_block = should_cache || paths.some((path) => path.is_intermediate);
		/** @type {Statement[]} */
		const statements = [];
		/** @type {Expression[]} */
		const assignments = [];

		for (const path of paths) {
			if (path.is_intermediate) {
				statements.push(
					b.var(path.node, /** @type {Expression} */ (context.visit(path.expression)))
				);
				continue;
			}

			let assignment = build_assignment('=', path.node, path.expression, context);
			if (assignment !== null) {
				changed = true;
			} else {
				assignment = b.assignment(
					'=',
					/** @type {Pattern} */ (context.visit(path.node)),
					/** @type {Expression} */ (context.visit(path.expression))
				);
			}

			if (needs_block) statements.push(b.stmt(assignment));
			else assignments.push(assignment);
		}

		if (!changed) {
			// No change to output -> nothing to transform -> we can keep the original assignment
			return null;
		}

		const is_standalone = context.path.at(-1)?.type === 'ExpressionStatement';

		if (needs_block) {
			if (!is_standalone) {
				// this is part of an expression, we need the sequence to end with the value
				statements.push(b.return(rhs));
			}

			const block = b.block(statements);
			const async = is_expression_async(value) || has_await_expression(block);
			const iife =
				async && context.state.is_instance && context.state.scope.function_depth === 1
					? async_arrow(block, [rhs])
					: b.arrow([rhs], block, async);
			const call = b.call(iife, value);

			return async ? b.await(call) : call;
		}

		const sequence = b.sequence(assignments);

		if (!is_standalone) {
			// this is part of an expression, we need the sequence to end with the value
			sequence.expressions.push(rhs);
		}

		return sequence;
	}

	if (node.left.type !== 'Identifier' && node.left.type !== 'MemberExpression') {
		throw new Error(`Unexpected assignment type ${node.left.type}`);
	}

	return build_assignment(node.operator, node.left, node.right, context);
}

/**
 * Use native destructuring for patterns that must suspend in their enclosing
 * scope. Setter bodies still go through the usual assignment transform.
 * @param {Pattern} target
 * @param {ClientContext | ServerContext} context
 */
function with_setters(target, context) {
	const ids = new Set(extract_identifiers(target));
	return /** @type {Pattern} */ (
		walk(/** @type {Node} */ (target), null, {
			Identifier(node) {
				if (ids.has(node) && context.state.scope.get(node.name)?.kind !== 'normal') {
					const setter = b.set('value', [b.stmt(b.assignment('=', node, b.id('$$value')))]);
					return b.member(b.object([setter]), 'value');
				}
			}
		})
	);
}

/**
 * Move loop targets into the body so they run with context restored after a top-level
 * `for await`, and assignments to reactive bindings go through the usual assignment transform.
 * @param {ForOfStatement | ForInStatement} node
 * @param {ClientContext | ServerContext} context
 */
export function visit_for_of_statement(node, context) {
	const { left } = node;
	const target = left.type === 'VariableDeclaration' ? left.declarations[0].id : left;
	const lexical = left.type === 'VariableDeclaration' && left.kind !== 'var';
	const top_level_await =
		node.type === 'ForOfStatement' &&
		node.await &&
		context.state.is_instance &&
		context.state.scope.function_depth === 1;
	const rewrite = top_level_await
		? !lexical || target.type !== 'Identifier'
		: left.type === 'MemberExpression' ||
			(left.type === 'Identifier' &&
				(context.state.scope.get(left.name)?.kind ?? 'normal') !== 'normal');
	if (!rewrite) {
		if (!top_level_await && (left.type === 'ArrayPattern' || left.type === 'ObjectPattern')) {
			// keep the native pattern, so keys and iterators are evaluated in order,
			// but write reactive identifiers through setters
			return {
				...node,
				left: /** @type {Pattern} */ (context.visit(with_setters(left, context))),
				right: /** @type {Expression} */ (context.visit(node.right)),
				body: /** @type {Statement} */ (context.visit(node.body))
			};
		}
		return context.next();
	}

	const value = b.id(context.state.scope.generate('$$value'));
	/** @type {Statement} */
	let init;
	if (lexical) {
		init = b.declaration(left.kind, [b.declarator(target, value)]);
	} else if (
		(target.type === 'ArrayPattern' || target.type === 'ObjectPattern') &&
		has_await_expression(target)
	) {
		init = b.stmt(b.assignment('=', with_setters(target, context), value));
	} else {
		const assignment = b.assignment('=', target, value);
		// carry `svelte-ignore` comments on the loop over to the generated assignment
		ignore_map.set(assignment, ignore_map.get(node) ?? []);
		init = b.stmt(assignment);
	}
	return {
		...node,
		left: b.const(value, null),
		right: /** @type {Expression} */ (context.visit(node.right)),
		body: b.block([
			/** @type {Statement} */ (context.visit(init)),
			/** @type {Statement} */ (context.visit(node.body))
		])
	};
}
