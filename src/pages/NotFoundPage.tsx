import { hrefFor } from '../components/router';
import { PageHeader } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="prose-page">
      <PageHeader title="Page not found" intro={<p>This address does not match any page of the site.</p>} />
      <p>
        <a className="button button--primary" href={hrefFor('/')}>
          Go to the home page
        </a>
      </p>
    </div>
  );
}
