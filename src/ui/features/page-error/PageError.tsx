import type { TabLoadError } from '../../../contracts/browser-state';
import { t } from '../../i18n';

type PageErrorProps = { error: TabLoadError; onRetry: () => void };

export function PageError({ error, onRetry }: PageErrorProps) {
  return (
    <div className="page-error" role="alert">
      <span>{t.pageError.message(error.url, error.description)}</span>
      <button type="button" onClick={onRetry}>
        {t.pageError.retry}
      </button>
    </div>
  );
}
