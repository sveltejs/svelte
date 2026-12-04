/** @import * as ESTree from 'estree' */
/** @import { ComponentAnalysis } from '../../types' */
import { walk } from 'zimmerframe';
import * as b from '#compiler/builders';

/**
 * Wraps an async function body so that any `await` whose result is followed by
 * more code (plus every subsequent `await` in the same function) is pickled with
 * `(await $.save(...))()`, and if any `await` was pickled, wraps the body in
 * `try { ... } finally { $.unsave(); }` so the restored context cannot leak into
 * foreign microtasks or concurrent SSR renders.
 *
 * @param {ESTree.Expression | ESTree.BlockStatement} body
 * @param {ESTree.Pattern[]} [params]
 * @returns {ESTree.ArrowFunctionExpression}
 */
export function async_arrow(body, params = []) {
	const result = pickle_awaits(body);

	if (!result.pickled) {
		return b.arrow(params, result.body, true);
	}

	const block =
		result.body.type === 'BlockStatement' ? result.body : b.block([b.return(result.body)]);

	return b.arrow(
		params,
		b.block([
			{
				type: 'TryStatement',
				block,
				handler: null,
				finalizer: b.block([b.stmt(b.call('$.unsave'))])
			}
		]),
		true
	);
}

/**
 * Walks an async function body (stopping at nested function boundaries) and wraps
 * any `await` that isn't the last evaluated expression — as well as every `await`
 * that follows a pickled one — in `(await $.save(...))()`.
 *
 * Also handles dev-mode `(await $.track_reactivity_loss(...))()` calls by replacing
 * `$.track_reactivity_loss` with `$.save` when pickling.
 *
 * @template {ESTree.Expression | ESTree.BlockStatement} T
 * @param {T} body
 * @returns {{ body: T, pickled: boolean }}
 */
function pickle_awaits(body) {
	let pickled = false;

	const result = /** @type {T} */ (
		walk(/** @type {ESTree.Node} */ (body), null, {
			// don't cross into nested functions
			FunctionDeclaration() {},
			FunctionExpression() {},
			ArrowFunctionExpression() {},

			CallExpression(node, context) {
				if (is_internal_await_call(node, 'save')) {
					const await_node = /** @type {ESTree.AwaitExpression} */ (node.callee);
					const save_call = /** @type {ESTree.CallExpression} */ (await_node.argument);
					const arg = save_call.arguments[0];
					const visited = /** @type {ESTree.Expression} */ (context.visit(arg));
					pickled = true;

					return visited === arg
						? node
						: b.call({ ...await_node, argument: b.call('$.save', visited) });
				}

				if (is_internal_await_call(node, 'track_reactivity_loss')) {
					const needs_context = needs_context_after(context.path, node);
					const await_node = /** @type {ESTree.AwaitExpression} */ (node.callee);
					const track_call = /** @type {ESTree.CallExpression} */ (await_node.argument);
					const arg = track_call.arguments[0];
					const visited = /** @type {ESTree.Expression} */ (context.visit(arg));

					if (pickled || needs_context) {
						pickled = true;
						return b.call({ ...await_node, argument: b.call('$.save', visited) });
					}

					return visited === arg
						? node
						: b.call({ ...await_node, argument: b.call('$.track_reactivity_loss', visited) });
				}

				context.next();
			},

			AwaitExpression(node, context) {
				const needs_context = needs_context_after(context.path, node);
				const argument = /** @type {ESTree.Expression} */ (context.visit(node.argument));

				if (pickled || needs_context) {
					pickled = true;
					return b.call({ ...node, argument: b.call('$.save', argument) });
				}

				return argument === node.argument ? node : { ...node, argument };
			}
		})
	);

	return { body: result, pickled };
}

/**
 * Matches `(await $.<name>(arg))()`
 * @param {ESTree.CallExpression} node
 * @param {string} name
 */
function is_internal_await_call(node, name) {
	if (
		node.arguments.length !== 0 ||
		node.callee.type !== 'AwaitExpression' ||
		node.callee.argument.type !== 'CallExpression' ||
		node.callee.argument.arguments.length !== 1
	) {
		return false;
	}

	const callee = node.callee.argument.callee;

	return (
		(callee.type === 'Identifier' && callee.name === `$.${name}`) ||
		(callee.type === 'MemberExpression' &&
			!callee.computed &&
			callee.object.type === 'Identifier' &&
			callee.object.name === '$' &&
			callee.property.type === 'Identifier' &&
			callee.property.name === name)
	);
}

/**
 * Matches internal compiler calls that don't read reactive state or component/SSR context
 * (`$.escape(...)`, `$.html(...)`, or `$$renderer.push(...)` with a non-function argument).
 * @param {ESTree.CallExpression} node
 */
function is_context_free_internal_call(node) {
	const callee = node.callee;

	const name =
		callee.type === 'Identifier'
			? callee.name
			: callee.type === 'MemberExpression' &&
				  !callee.computed &&
				  callee.object.type === 'Identifier' &&
				  callee.property.type === 'Identifier'
				? `${callee.object.name}.${callee.property.name}`
				: null;

	if (name === '$.escape' || name === '$.html') {
		return true;
	}

	if (
		name === '$$renderer.push' &&
		node.arguments.length === 1 &&
		node.arguments[0].type !== 'ArrowFunctionExpression' &&
		node.arguments[0].type !== 'FunctionExpression'
	) {
		return true;
	}

	return false;
}

/**
 * Returns `true` if evaluating `node` is guaranteed not to read reactive state,
 * access component/SSR context, or invoke user code.
 * @param {ESTree.Node | null | undefined} node
 * @returns {boolean}
 */
function is_context_free(node) {
	if (!node) return true;

	switch (node.type) {
		case 'Literal':
		case 'Identifier':
		case 'FunctionExpression':
		case 'ArrowFunctionExpression':
			return true;

		case 'AssignmentExpression':
			return node.left.type === 'Identifier' && is_context_free(node.right);

		case 'UnaryExpression':
			return node.operator !== 'delete' && is_context_free(node.argument);

		case 'BinaryExpression':
		case 'LogicalExpression':
			return is_context_free(node.left) && is_context_free(node.right);

		case 'ConditionalExpression':
			return (
				is_context_free(node.test) &&
				is_context_free(node.consequent) &&
				is_context_free(node.alternate)
			);

		case 'ArrayExpression':
			return node.elements.every(
				(el) => el === null || (el.type !== 'SpreadElement' && is_context_free(el))
			);

		case 'ObjectExpression':
			return node.properties.every(
				(prop) =>
					prop.type === 'Property' &&
					(!prop.computed || is_context_free(prop.key)) &&
					is_context_free(prop.value)
			);

		case 'TemplateLiteral':
		case 'SequenceExpression':
			return node.expressions.every(is_context_free);

		case 'CallExpression':
			return (
				is_context_free_internal_call(node) &&
				node.arguments.every((arg) => arg.type !== 'SpreadElement' && is_context_free(arg))
			);

		default:
			return false;
	}
}

/**
 * @param {ESTree.Statement} stmt
 * @returns {boolean}
 */
function is_context_free_statement(stmt) {
	switch (stmt.type) {
		case 'EmptyStatement':
			return true;
		case 'ExpressionStatement':
			return is_context_free(stmt.expression);
		case 'ReturnStatement':
			return is_context_free(stmt.argument);
		default:
			return false;
	}
}

/**
 * Returns `true` if any code executing after `node` in the same async function
 * might read reactive state, access component/SSR context, or invoke user code.
 * @param {ESTree.Node[]} path
 * @param {ESTree.Node} node
 * @returns {boolean}
 */
function needs_context_after(path, node) {
	let i = path.length;

	while (i--) {
		const parent = path[i];

		switch (parent.type) {
			case 'ArrayExpression': {
				const index = parent.elements.indexOf(/** @type {any} */ (node));
				for (let j = index + 1; j < parent.elements.length; j++) {
					const el = parent.elements[j];
					if (el !== null && (el.type === 'SpreadElement' || !is_context_free(el))) {
						return true;
					}
				}
				break;
			}

			case 'AssignmentExpression':
				// destructuring or member-expression setters run after `right`
				if (parent.left.type !== 'Identifier') return true;
				if (node === parent.left && !is_context_free(parent.right)) return true;
				break;

			case 'BinaryExpression':
			case 'LogicalExpression':
				if (node === parent.left && !is_context_free(parent.right)) return true;
				break;

			case 'UnaryExpression':
				if (parent.operator === 'delete') return true;
				break;

			case 'ConditionalExpression':
				if (
					node === parent.test &&
					(!is_context_free(parent.consequent) || !is_context_free(parent.alternate))
				) {
					return true;
				}
				break;

			case 'CallExpression': {
				if (!is_context_free_internal_call(parent)) return true;
				const index = parent.arguments.indexOf(/** @type {any} */ (node));
				for (let j = index + 1; j < parent.arguments.length; j++) {
					const arg = parent.arguments[j];
					if (arg.type === 'SpreadElement' || !is_context_free(arg)) return true;
				}
				break;
			}

			case 'MemberExpression':
				return true;

			case 'ObjectExpression': {
				const index = parent.properties.indexOf(/** @type {any} */ (node));
				for (let j = index + 1; j < parent.properties.length; j++) {
					const prop = parent.properties[j];
					if (
						prop.type !== 'Property' ||
						(prop.computed && !is_context_free(prop.key)) ||
						!is_context_free(prop.value)
					) {
						return true;
					}
				}
				break;
			}

			case 'Property':
				if (node === parent.key && !is_context_free(parent.value)) return true;
				break;

			case 'SequenceExpression': {
				const index = parent.expressions.indexOf(/** @type {any} */ (node));
				for (let j = index + 1; j < parent.expressions.length; j++) {
					if (!is_context_free(parent.expressions[j])) return true;
				}
				break;
			}

			case 'TemplateLiteral': {
				const index = parent.expressions.indexOf(/** @type {any} */ (node));
				for (let j = index + 1; j < parent.expressions.length; j++) {
					if (!is_context_free(parent.expressions[j])) return true;
				}
				break;
			}

			case 'ChainExpression':
				break;

			case 'ExpressionStatement':
				break;

			case 'ReturnStatement':
				for (let j = i - 1; j >= 0; j--) {
					const ancestor = path[j];
					if (
						ancestor.type === 'TryStatement' &&
						ancestor.finalizer &&
						path[j + 1] !== ancestor.finalizer
					) {
						return true;
					}
				}
				return false;

			case 'BlockStatement': {
				const index = parent.body.indexOf(/** @type {any} */ (node));
				for (let j = index + 1; j < parent.body.length; j++) {
					if (!is_context_free_statement(parent.body[j])) return true;
				}
				break;
			}

			case 'IfStatement':
				if (node === parent.test) return true;
				break;

			case 'TryStatement':
				if (parent.finalizer && node !== parent.finalizer) return true;
				break;

			case 'CatchClause':
				break;

			default:
				return true;
		}

		node = parent;
	}

	return false;
}

/**
 * Transforms the body of the instance script in such a way that await expressions are made non-blocking as much as possible.
 *
 * Example Transformation:
 * ```js
 * let x = 1;
 * let data = await fetch('/api');
 * let y = data.value;
 * ```
 * becomes:
 * ```js
 * let x = 1;
 * var data, y;
 * var $$promises = $.run([
 *   () => data = await fetch('/api'),
 *   () => y = data.value
 * ]);
 * ```
 * where `$$promises` is an array of promises that are resolved in the order they are declared,
 * and which expressions in the template can await on like `await $$promises[0]` which means they
 * wouldn't have to wait for e.g. `$$promises[1]` to resolve.
 *
 * @param {ComponentAnalysis['instance_body']} instance_body
 * @param {ESTree.Expression} runner
 * @param {(node: ESTree.Node) => ESTree.Node} transform
 * @returns {Array<ESTree.Statement | ESTree.VariableDeclaration>}
 */
export function transform_body(instance_body, runner, transform) {
	// Any sync statements before the first await expression
	const statements = instance_body.sync.map(
		(node) => /** @type {ESTree.Statement | ESTree.VariableDeclaration} */ (transform(node))
	);

	// Declarations for the await expressions (they will assign to them; need to be hoisted to be available in whole instance scope)
	if (instance_body.declarations.length > 0) {
		statements.push(
			b.declaration(
				'var',
				instance_body.declarations.map((id) => b.declarator(id))
			)
		);
	}

	// Thunks for the await expressions
	if (instance_body.async.length > 0) {
		const thunks = instance_body.async.map((entry) => {
			/** @type {ESTree.Statement[]} */
			const entry_statements = [];

			for (const node of entry.nodes) {
				entry_statements.push(...transform_async_node(node, transform));
			}

			if (entry_statements.length === 0) {
				// Keep indices stable for async sequencing while avoiding array holes in run([...]).
				return b.thunk(b.void0, false);
			}

			if (entry_statements.length === 1 && entry_statements[0].type === 'ExpressionStatement') {
				return b.thunk(entry_statements[0].expression, entry.has_await);
			}

			return b.thunk(b.block(entry_statements), entry.has_await);
		});

		// TODO get the `$$promises` ID from scope
		statements.push(b.var('$$promises', b.call(runner, b.array(thunks))));
	}

	return statements;
}

/**
 * @param {ESTree.Statement | ESTree.VariableDeclarator} node
 * @param {(node: ESTree.Node) => ESTree.Node} transform
 * @returns {ESTree.Statement[]}
 */
function transform_async_node(node, transform) {
	if (node.type === 'VariableDeclarator') {
		const visited = /** @type {ESTree.VariableDeclaration | ESTree.EmptyStatement} */ (
			transform(b.var(node.id, node.init))
		);

		return visited.type === 'VariableDeclaration'
			? visited.declarations.map((node) => {
					if (
						node.id.type === 'Identifier' &&
						(node.id.name.startsWith('$$d') || node.id.name.startsWith('$$array'))
					) {
						// This intermediate declaration is created in VariableDeclaration.js;
						// subsequent statements may depend on it.
						return b.var(node.id, node.init);
					}

					return b.stmt(b.assignment('=', node.id, node.init ?? b.void0));
				})
			: [];
	}

	if (node.type === 'ClassDeclaration') {
		return [
			b.stmt(
				b.assignment(
					'=',
					node.id,
					/** @type {ESTree.ClassExpression} */ ({ ...node, type: 'ClassExpression' })
				)
			)
		];
	}

	if (node.type === 'ExpressionStatement') {
		// The expression may be a $inspect call, which will be transformed into an empty statement.
		const expression = /** @type {ESTree.Expression | ESTree.EmptyStatement} */ (
			transform(node.expression)
		);

		if (expression.type === 'EmptyStatement') {
			return [];
		}

		if (expression.type === 'AwaitExpression') {
			return [b.stmt(expression)];
		}

		return [b.stmt(b.unary('void', expression))];
	}

	const statement = /** @type {ESTree.Statement | ESTree.EmptyStatement} */ (transform(node));
	return statement.type === 'EmptyStatement' ? [] : [statement];
}
