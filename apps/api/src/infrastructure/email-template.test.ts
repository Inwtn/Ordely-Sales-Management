import { describe, expect, it } from 'vitest';
import { actionEmail } from './email-template.js';

const content = {
  to: 'ana@teste.dev',
  subject: 'Convite',
  title: 'Você foi convidado',
  message: 'Entre na organização <a href="https://golpe.test">Loja & Cia</a>.',
  action: { label: 'Aceitar convite', url: 'https://app.test/convite?a=1&b=2' },
  note: 'O convite vale por 7 dias.',
};

describe('actionEmail', () => {
  const email = actionEmail('https://app.test', content);

  it('does not let user content become markup', () => {
    expect(email.html).not.toContain('<a href="https://golpe.test"');
    expect(email.html).toContain('&lt;a href=&quot;https://golpe.test&quot;&gt;Loja &amp; Cia');
  });

  it('links the action in both versions', () => {
    expect(email.html).toContain('href="https://app.test/convite?a=1&amp;b=2"');
    expect(email.text).toContain('Aceitar convite: https://app.test/convite?a=1&b=2');
  });

  it('loads the logo from the app', () => {
    expect(email.html).toContain('src="https://app.test/icon-192.png"');
  });
});
