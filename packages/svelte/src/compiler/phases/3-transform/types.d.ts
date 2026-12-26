import type { Scope } from '../scope.js';
import type { AST, ValidatedModuleCompileOptions } from '#compiler';
import type { Analysis, StateFields } from '../types.js';
import type { Identifier, Program } from 'estree';

export interface TransformState {
	readonly shared: { class_key?: Identifier };
	readonly hoisted: Program['body'];
	readonly analysis: Analysis;
	readonly options: ValidatedModuleCompileOptions;
	readonly scope: Scope;
	readonly scopes: Map<AST.SvelteNode, Scope>;

	/** `true` if we're transforming the contents of `<script>` */
	readonly is_instance: boolean;

	readonly state_fields: StateFields | null;
}
