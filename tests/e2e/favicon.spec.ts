import { expect, navigate, test } from './glove-app';

// FEAT-089: a aba mostra o ícone do site. Escolher só ícones do mesmo site é coberto em
// src/main/domain/favicon/favicon.test.ts.

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" fill="red"/></svg>';

test.use({
  pages: {
    '/com-icone': '<title>Com ícone</title><link rel="icon" href="/icone.svg">ok',
    '/icone.svg': ICON,
  },
});

test('a aba troca o globo pelo ícone do site', async ({ glove: { ui }, server }) => {
  await navigate(ui, server.url('/com-icone'));
  const tab = ui.getByRole('tab', { name: /^Com ícone/ });
  await expect(tab.locator('img.tab-favicon')).toHaveAttribute(
    'src',
    /^data:image\/svg\+xml;base64,/,
  );
});
