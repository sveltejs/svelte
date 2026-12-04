/** @import * as ESTree from 'estree' */
/** @import { Context } from 'zimmerframe' */
/** @import { ComponentAnalysis } from '../../types' */
import { walk } from 'zimmerframe';
import * as b from '#compiler/builders';

/**
 * Wraps an async function body so that any `await` whose result is followed by
 * code that may read state/context (plus every subsequent `await` in the same
 * function) is pickled with `(await $.save(...))()`, and if any `await` was
 * pickled, wraps the body in `try { ... } finally { $.unsave(); }` so the restored
 * context cannot leak into foreign microtasks or concurrent SSR renders.
 *
 * @param {ESTree.Expression | ESTree.BlockStatement} body
 * @param {ESTree.Pattern[]} [params]
 * @returns {ESTree.ArrowFunctionExpression}
 */
export function async_arrow(body, params = []) {
	/** All awaits in `body` that need `(await $.save(...))()` */
	/** @type {Set<ESTree.AwaitExpression>} */
	const pickled = new Set();

	/** Awaits on the current control-flow path that haven't needed context yet */
	/** @type {Set<ESTree.AwaitExpression>} */
	let pending = new Set();

	/** Whether a pickled await has already executed on the current control-flow path */
	let has_pickled = false;

	function need_context() {
		if (pending.size > 0) {
			for (const node of pending) {
				pickled.add(node);
			}
			pending.clear();
			has_pickled = true;
		}
	}

	/**
	 * @param {ESTree.Node} _
	 * @param {Context<ESTree.Node, null>} context
	 */
	function visit_and_need_context(_, context) {
		context.next();
		need_context();
	}

	/**
	 * @param {ESTree.ConditionalExpression | ESTree.IfStatement} node
	 * @param {Context<ESTree.Node, null>} context
	 */
	function visit_branch(node, context) {
		context.visit(node.test);

		const saved_pending = new Set(pending);
		const saved_pickled = has_pickled;

		context.visit(node.consequent);
		const consequent_pending = pending;
		const consequent_pickled = has_pickled;

		pending = saved_pending;
		has_pickled = saved_pickled;
		if (node.alternate) context.visit(node.alternate);

		for (const p of consequent_pending) pending.add(p);
		has_pickled ||= consequent_pickled;
	}

	// Pass 1: walk in execution order to discover which awaits need `$.save`
	walk(/** @type {ESTree.Node} */ (body), null, {
		// don't cross into nested functions
		FunctionDeclaration() {},
		FunctionExpression() {},
		ArrowFunctionExpression() {},

		AwaitExpression(node, context) {
			context.next();
			// `await` synchronously reads `.then` on its argument (which can read state/context),
			// and any await after a pickled await must also go through `$.save` to run `unsave()`
			need_context();
			if (has_pickled) {
				pickled.add(node);
			} else {
				pending.add(node);
			}
		},

		CallExpression(node, context) {
			context.next();
			if (!is_context_free_internal_call(node)) {
				need_context();
			}
		},

		UnaryExpression(node, context) {
			context.next();
			if (node.operator === 'delete') {
				need_context();
			}
		},

		AssignmentExpression(node, context) {
			if (node.left.type === 'Identifier') {
				context.visit(node.right);
			} else if (node.left.type === 'MemberExpression') {
				context.visit(node.left);
				context.visit(node.right);
				need_context();
			} else {
				// destructuring pattern: RHS evaluates before pattern defaults/computed keys
				context.visit(node.right);
				context.visit(node.left);
				need_context();
			}
		},

		VariableDeclarator(node, context) {
			if (node.init) context.visit(node.init);
			if (node.id.type !== 'Identifier') {
				context.visit(node.id);
				need_context();
			}
		},

		MemberExpression: visit_and_need_context,
		NewExpression: visit_and_need_context,
		SpreadElement: visit_and_need_context,
		TaggedTemplateExpression: visit_and_need_context,
		UpdateExpression: visit_and_need_context,
		ForStatement: visit_and_need_context,
		ForInStatement: visit_and_need_context,
		ForOfStatement: visit_and_need_context,
		WhileStatement: visit_and_need_context,
		DoWhileStatement: visit_and_need_context,

		ConditionalExpression: visit_branch,
		IfStatement: visit_branch
	});

	if (pickled.size === 0) {
		return b.arrow(params, body, true);
	}

	// Pass 2: rewrite only the discovered awaits and wrap in `try { ... } finally { $.unsave(); }`
	const transformed = /** @type {ESTree.Expression | ESTree.BlockStatement} */ (
		walk(/** @type {ESTree.Node} */ (body), null, {
			FunctionDeclaration() {},
			FunctionExpression() {},
			ArrowFunctionExpression() {},

			AwaitExpression(node, context) {
				const argument = /** @type {ESTree.Expression} */ (context.visit(node.argument));

				if (pickled.has(node)) {
					return b.call({ ...node, argument: b.call('$.save', argument) });
				}

				if (argument !== node.argument) {
					return { ...node, argument };
				}
			}
		})
	);

	const block = b.block([
		{
			type: 'TryStatement',
			block: transformed.type === 'BlockStatement' ? transformed : b.block([b.return(transformed)]),
			finalizer: b.block([b.stmt(b.call('$.unsave'))])
		}
	]);

	return b.arrow(params, block, true);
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
