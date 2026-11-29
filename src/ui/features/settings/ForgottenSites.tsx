import { useEffect, useState } from 'react';
import { FORGET_SITES_CHOICES, type ForgetSitesAfter } from '../../../contracts/forgotten-sites';
import { t } from '../../i18n';
import { Choice } from './Choice';
import { RadioGroup } from './RadioGroup';

const CHOICES: readonly ForgetSitesAfter[] = [...FORGET_SITES_CHOICES, null];

/**
 * Faxina de sites esquecidos (FEAT-108): o prazo sem visita até os dados do site saírem, e
 * quantos sites a faxina limpou neste mês. Os sites mantidos acima nunca saem.
 */
export function ForgottenSites({ forgetSitesAfter }: { forgetSitesAfter: ForgetSitesAfter }) {
  const text = t.settings.forgottenSites;
  const [cleaned, setCleaned] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    void window.glove.settings.forgottenSites().then((result) => {
      if (live && result.ok) setCleaned(result.value.cleanedThisMonth);
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <>
      <h4 id="settings-forgotten-sites">{text.title}</h4>
      <p className="settings-hint">{text.hint}</p>
      <RadioGroup labelledBy="settings-forgotten-sites">
        {CHOICES.map((days) => (
          <Choice
            key={String(days)}
            label={text.choice(days)}
            checked={forgetSitesAfter === days}
            onSelect={() => {
              void window.glove.settings.setForgetSitesAfter(days);
            }}
          />
        ))}
      </RadioGroup>
      {cleaned !== null && (
        <p className="settings-hint" data-testid="forgotten-sites-report">
          {text.report(cleaned)}
        </p>
      )}
    </>
  );
}
