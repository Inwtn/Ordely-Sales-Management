import type { Email } from './mailer.js';

export interface ActionEmail {
  readonly to: string;
  readonly subject: string;
  readonly title: string;
  readonly message: string;
  /** Os dados da mensagem, para conferir de relance: loja, perfil, conta. Sem endereços. */
  readonly details?: readonly { readonly label: string; readonly value: string }[];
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

// As cores de docs/DESIGN.md. Os leitores de e-mail só respeitam estilos na própria tag; a classe
// existe para o modo escuro, nos que o aceitam (Apple Mail, iOS e parte do Gmail).
const STYLE = `<style>
:root{color-scheme:light dark;supported-color-schemes:light dark;}
@media (prefers-color-scheme:dark){
.bg{background:#0F1216!important;}
.head{background:#06080A!important;}
.card{background:#171B21!important;border-color:#2A313B!important;}
.panel{background:#1F242C!important;border-color:#2A313B!important;}
.ink{color:#E8EBF0!important;}
.soft{color:#C3CAD6!important;}
.muted{color:#A0A9B8!important;}
.rule{border-color:#2A313B!important;}
.btn{background:#7350E6!important;}
.link{color:#B6A1FF!important;}
}
@media (max-width:480px){
.pad{padding-left:24px!important;padding-right:24px!important;}
.title{font-size:27px!important;line-height:33px!important;}
}
</style>`;

/**
 * E-mail com uma única ação, em texto e em HTML. O HTML usa tabelas e estilos na própria tag,
 * que é o que os leitores de e-mail respeitam; cores e raios seguem docs/DESIGN.md.
 */
export function actionEmail(appUrl: string, content: ActionEmail): Email {
  const { to, subject, title, message, details = [], action, note } = content;
  const hero = escapeHtml(new URL('/ordely-open-graph.png', appUrl).toString());
  const url = escapeHtml(action.url);

  const rows = details
    .map(
      (detail, index) => `<tr>
<td class="muted rule" style="padding:14px 16px 14px 20px;${index > 0 ? 'border-top:1px solid #E6E9EE;' : ''}font-size:13px;line-height:20px;color:#5E687C;vertical-align:top;white-space:nowrap;">${escapeHtml(detail.label)}</td>
<td class="ink rule" align="right" style="padding:14px 20px 14px 0;${index > 0 ? 'border-top:1px solid #E6E9EE;' : ''}font-size:15px;line-height:20px;font-weight:600;color:#11151B;word-break:break-word;">${escapeHtml(detail.value)}</td>
</tr>`,
    )
    .join('\n');
  const list = details.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="panel" style="margin:0 0 32px;background:#F5F6F8;border:1px solid #E6E9EE;border-radius:6px;">
${rows}
</table>`
    : '';

  return {
    to,
    subject,
    text: [
      title,
      message,
      details.map((detail) => `${detail.label}: ${detail.value}`).join('\n'),
      `${action.label}: ${action.url}`,
      note,
      'A Ordely nunca pede sua senha por e-mail.',
    ]
      .filter(Boolean)
      .join('\n\n'),
    html: `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(subject)}</title>
${STYLE}
</head>
<body class="bg" style="margin:0;padding:0;background:#F0F1F3;font-family:${FONT};color:#11151B;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(message)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#F0F1F3;">
<tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td class="head" style="background:#11151B;border-radius:6px 6px 0 0;font-size:0;line-height:0;">
<img src="${hero}" width="560" alt="Ordely" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:6px 6px 0 0;font-family:${FONT};font-size:32px;line-height:96px;font-weight:700;color:#FFFFFF;text-align:center;">
</td></tr>
<tr><td class="card pad" style="background:#FFFFFF;border:1px solid #DDE1E7;border-top:0;border-radius:0 0 6px 6px;padding:40px 40px 36px;">
<h1 class="title ink" style="margin:0 0 16px;font-size:32px;line-height:38px;font-weight:800;letter-spacing:-0.9px;color:#11151B;">${escapeHtml(title)}</h1>
<p class="soft" style="margin:0 0 32px;font-size:17px;line-height:28px;color:#3C4655;">${escapeHtml(message)}</p>
${list}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="center" class="btn" style="background:#6A42E0;border-radius:4px;">
<a href="${url}" style="display:block;padding:20px 24px;font-size:17px;line-height:24px;font-weight:700;color:#FFFFFF;text-decoration:none;">${escapeHtml(action.label)}</a>
</td>
</tr></table>
<p class="muted" style="margin:24px 0 0;font-size:14px;line-height:22px;color:#5E687C;">${escapeHtml(note)}</p>
<p class="muted rule" style="margin:28px 0 0;padding-top:20px;border-top:1px solid #DDE1E7;font-size:12px;line-height:18px;color:#5E687C;">Se o botão não funcionar, copie este endereço no navegador:<br><a class="link" href="${url}" style="color:#5630C4;word-break:break-all;">${url}</a></p>
</td></tr>
<tr><td align="center" class="muted" style="padding:24px 8px 0;font-size:12px;line-height:20px;color:#5E687C;">A Ordely nunca pede sua senha por e-mail.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`,
  };
}
