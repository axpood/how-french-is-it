import { createContext, useContext, useMemo, type ReactNode } from 'react';
import datasetJson from '../data/dataset.json';
import benchmarksJson from '../data/benchmarks.json';
import type { Benchmarks, Dataset } from '../lib/types';
import { createDataApi, type DataApi } from '../lib/data';
import { buildOriginStyles, type OriginStyle } from '../lib/colours';

interface DataContextValue {
  api: DataApi;
  dataset: Dataset;
  benchmarks: Benchmarks;
  styles: Record<string, OriginStyle>;
}

const DataContext = createContext<DataContextValue | null>(null);

export const defaultDataset = datasetJson as Dataset;
export const defaultBenchmarks = benchmarksJson as Benchmarks;

export function DataProvider({
  dataset = defaultDataset,
  benchmarks = defaultBenchmarks,
  children,
}: {
  dataset?: Dataset;
  benchmarks?: Benchmarks;
  children: ReactNode;
}) {
  const value = useMemo(
    () => ({ api: createDataApi(dataset), dataset, benchmarks, styles: buildOriginStyles(dataset) }),
    [dataset, benchmarks],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>.');
  return ctx;
}
