import type { MaybePromise } from '#shared';
import type { Element } from './dev';
import type { Renderer } from './renderer';

export interface SSRContext {
	/** parent */
	p: null | SSRContext;
	/** component context */
	c: null | Map<unknown, unknown>;
	/** renderer */
	r: null | Renderer;
	/** True if initialized, i.e. an `await` was reached */
	i: boolean;
	/** dev mode only: the current component function */
	function?: any;
	/** dev mode only: the current element */
	element?: Element;
}

export interface HydratableLookupEntry {
	value: unknown;
	serialized: string;
	promises?: Array<Promise<void>>;
	/** dev-only */
	stack?: string;
}

export interface HydratableContext {
	lookup: Map<string, HydratableLookupEntry>;
	comparisons: Promise<void>[];
	unresolved_promises: Map<Promise<string>, string>;
}

export interface RenderContext {
	hydratable: HydratableContext;
	/** Subscriptions not yet stopped by unsubscribe_stores. Null once teardown starts. */
	store_cleanup?: Set<() => void> | null;
}
