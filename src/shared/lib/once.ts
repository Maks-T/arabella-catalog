/** Запоминает промис по ключу. Неудачная загрузка забывается, её можно повторить */
export function once<K, V>(make: (key: K) => Promise<V>) {
  const cache = new Map<K, Promise<V>>();
  return (key: K) => {
    const known = cache.get(key);
    if (known) return known;
    const promise = make(key);
    cache.set(key, promise);
    promise.catch(() => cache.delete(key));
    return promise;
  };
}
