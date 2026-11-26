import type { ReceiptEntry } from '../../../contracts/trackers';
import { t } from '../../i18n';

type PageReceiptProps = {
  receipt: readonly ReceiptEntry[];
  onOpenTrackers: () => void;
};

/** O recibo da página (FEAT-056): com quem ela tentou falar e foi barrada. */
export function PageReceipt({ receipt, onOpenTrackers }: PageReceiptProps) {
  const text = t.trackers;
  return (
    <section className="page-receipt" aria-labelledby="page-receipt-title">
      {receipt.length > 0 && (
        <>
          <h3 id="page-receipt-title">{text.receiptTitle}</h3>
          <ul>
            {receipt.map(({ site, count }) => (
              <li key={site}>
                <span>{site}</span>
                <span className="page-receipt-count">{count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="page-receipt-open" onClick={onOpenTrackers}>
        {text.open}
      </button>
    </section>
  );
}
