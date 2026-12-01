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

  it('shows the details in both versions and escapes them', () => {
    const detailed = actionEmail('https://app.test', {
      ...content,
      message: 'Entre na loja.',
      details: [
        { label: 'Loja', value: 'Loja <b>& Cia</b>' },
        { label: 'Seu perfil', value: 'Vendedor' },
      ],
    });
    expect(detailed.html).toContain('Loja &lt;b&gt;&amp; Cia&lt;/b&gt;');
    expect(detailed.html).not.toContain('<b>& Cia</b>');
    expect(detailed.text).toContain('Loja: Loja <b>& Cia</b>\nSeu perfil: Vendedor');
    // O primeiro endereço do texto continua sendo o da ação: os testes leem o link dele.
    expect(detailed.text.match(/https?:\/\/\S+/)?.[0]).toBe('https://app.test/convite?a=1&b=2');
    expect(email.html).not.toContain('Seu perfil');
  });

  it('has a dark mode and a reminder that the password is never asked', () => {
    expect(email.html).toContain('prefers-color-scheme:dark');
    expect(email.html).toContain('A Ordely nunca pede sua senha por e-mail.');
    expect(email.text).toContain('A Ordely nunca pede sua senha por e-mail.');
  });

  it('loads the brand art from the app', () => {
    expect(email.html).toContain('src="https://app.test/ordely-open-graph.png"');
  });
});
