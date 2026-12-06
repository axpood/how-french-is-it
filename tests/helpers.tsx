import { render } from '@testing-library/react';
import axe from 'axe-core';
import { App } from '../src/App';
import { hrefFor } from '../src/components/router';
import { DataProvider, defaultDataset } from '../src/components/DataContext';
import type { Dataset } from '../src/lib/types';

export function renderAt(path: string, dataset: Dataset = defaultDataset) {
  window.history.replaceState(null, '', hrefFor(path));
  return render(
    <DataProvider dataset={dataset}>
      <App />
    </DataProvider>,
  );
}

/** Runs axe-core on the whole document. Colour contrast needs real layout, so it is checked in the browser QA instead. */
export async function axeViolations() {
  const result = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations;
}
