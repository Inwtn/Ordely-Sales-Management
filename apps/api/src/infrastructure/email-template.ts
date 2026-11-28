import type { Email } from './mailer.js';

export interface ActionEmail {
  readonly to: string;
  readonly subject: string;
  readonly title: string;
  readonly message: string;
  readonly action: { readonly label: string; readonly url: string };
  readonly note: string;
}

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ENTITIES[char]!);

const FONT = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * E-mail com uma única ação, em texto e em HTML. O HTML usa tabelas e estilos na própria tag,
 * que é o que os leitores de e-mail respeitam; cores e raios seguem docs/DESIGN.md.
 */
export function actionEmail(appUrl: string, content: ActionEmail): Email {
  const { to, subject, title, message, action, note } = content;
  const logo = escapeHtml(new URL('/icon-192.png', appUrl).toString());
  const url = escapeHtml(action.url);

  return {
    to,
    subject,
    text: `${title}\n\n${message}\n\n${action.label}: ${action.url}\n\n${note}`,
    html: `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F0F1F3;font-family:${FONT};color:#11151B;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(message)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F0F1F3;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td style="background:#11151B;border-radius:6px 6px 0 0;padding:20px 28px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:10px;"><img src="${logo}" width="32" height="32" alt="" style="display:block;border:0;"></td>
<td style="font-size:20px;font-weight:700;letter-spacing:-0.5px;color:#FFFFFF;">Ordely</td>
</tr></table>
</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #DDE1E7;border-top:0;border-radius:0 0 6px 6px;padding:32px 28px 28px;">
<h1 style="margin:0 0 12px;font-size:22px;line-height:28px;font-weight:700;">${escapeHtml(title)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:24px;">${escapeHtml(message)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="center" style="background:#FF854D;border-radius:4px;">
<a href="${url}" style="display:block;padding:14px 20px;font-size:15px;line-height:20px;font-weight:700;color:#11151B;text-decoration:none;">${escapeHtml(action.label)}</a>
</td>
</tr></table>
<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:#5E687C;">${escapeHtml(note)}</p>
<p style="margin:20px 0 0;padding-top:20px;border-top:1px solid #DDE1E7;font-size:12px;line-height:18px;color:#5E687C;">Se o botão não funcionar, copie este endereço no navegador:<br><a href="${url}" style="color:#A94008;word-break:break-all;">${url}</a></p>
</td></tr>
<tr><td align="center" style="padding:20px 8px 0;font-size:12px;line-height:18px;color:#5E687C;">Gestão de vendas e pedidos orientada à demanda.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`,
  };
}
