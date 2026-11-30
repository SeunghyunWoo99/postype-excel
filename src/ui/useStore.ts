import { useLayoutEffect, useState } from 'preact/hooks';
import type { Store } from '../reader/store';

export function useStore<T>(store: Store<T>): T {
  const [, setTick] = useState(0);
  useLayoutEffect(() => store.subscribe(() => setTick((n) => n + 1)), [store]);
  return store.get();
}
