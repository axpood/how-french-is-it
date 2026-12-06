import { Layout } from './components/Layout';
import { useHashRoute } from './components/router';
import { ErrorBoundary } from './components/ui';
import { HomePage } from './pages/HomePage';
import { QuizPage } from './pages/QuizPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { OverviewPage } from './pages/OverviewPage';
import { FindingsPage } from './pages/FindingsPage';
import { TimePage } from './pages/TimePage';
import { ComparePage } from './pages/ComparePage';
import { MethodPage } from './pages/MethodPage';
import { LimitationsPage } from './pages/LimitationsPage';
import { SourcesPage } from './pages/SourcesPage';
import { NotFoundPage } from './pages/NotFoundPage';

const PAGES: Record<string, () => React.JSX.Element> = {
  '/': HomePage,
  '/quiz': QuizPage,
  '/findings': FindingsPage,
  '/explorer': ExplorerPage,
  '/overview': OverviewPage,
  '/time': TimePage,
  '/compare': ComparePage,
  '/method': MethodPage,
  '/limitations': LimitationsPage,
  '/sources': SourcesPage,
};

export function App() {
  const path = useHashRoute();
  const Page = PAGES[path] ?? NotFoundPage;
  return (
    <Layout path={path}>
      <ErrorBoundary resetKey={path}>
        <Page key={path} />
      </ErrorBoundary>
    </Layout>
  );
}
