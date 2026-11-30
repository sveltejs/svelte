/** @type {Array<() => void>} */
let resolvers = [];

/**
 * @template T
 * @param {T} value
 * @returns {Promise<T>}
 */
export function load(value) {
	const deferred = Promise.withResolvers();
	resolvers.push(() => deferred.resolve(value));
	return deferred.promise;
}

export function resolve() {
	for (const fn of resolvers.splice(0)) fn();
}
