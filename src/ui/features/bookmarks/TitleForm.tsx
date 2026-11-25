import type { SubmitEvent } from 'react';
import { MAX_BOOKMARK_TITLE_LENGTH } from '../../../contracts/bookmarks';
import { t } from '../../i18n';

type TitleFormProps = {
  label: string;
  submitLabel: string;
  defaultValue?: string;
  /** Mostra o rótulo também como dica dentro do campo vazio. */
  showPlaceholder?: boolean;
  onSubmit: (title: string) => void;
  onCancel: () => void;
};

/** O campo de nome de uma pasta nova ou de um favorito sendo renomeado. */
export function TitleForm(props: TitleFormProps) {
  const { label, submitLabel, defaultValue, showPlaceholder = false, onSubmit, onCancel } = props;
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(titleOf(event.currentTarget));
  };
  return (
    <form className="bookmarks-form" onSubmit={submit}>
      <input
        name="title"
        aria-label={label}
        placeholder={showPlaceholder ? label : undefined}
        defaultValue={defaultValue}
        maxLength={MAX_BOOKMARK_TITLE_LENGTH}
        autoFocus
      />
      <button type="submit">{submitLabel}</button>
      <button type="button" onClick={onCancel}>
        {t.bookmarks.cancel}
      </button>
    </form>
  );
}

function titleOf(form: HTMLFormElement): string {
  const value = new FormData(form).get('title');
  return typeof value === 'string' ? value : '';
}
