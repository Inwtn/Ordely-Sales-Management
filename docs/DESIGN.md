# Ordely — Direção visual e design system

> **Status: proposta para aprovação.** Paleta, tipografia e tokens abaixo são a recomendação inicial. Eles só viram definitivos depois do protótipo de validação (§10) e da decisão sobre o nome (PRODUCT D1). Logotipo e slogan não são definidos aqui.

---

## 1. Direção

### Conceito: "livro-caixa bem feito"

A Ordely substitui o caderno, a planilha e a conversa do WhatsApp. A interface deve passar o que um bom livro-caixa passa: **números alinhados, nada fora do lugar, tudo rastreável**. É precisa sem ser fria, densa sem ser confusa.

O que isso significa na prática:
- **Os números são o conteúdo principal.** Quantidades e valores usam algarismos tabulares, alinhados à direita, com hierarquia clara entre o que é estimado e o que é realizado.
- **Estrutura por linhas e espaçamento, não por caixas.** Linhas finas e alinhamento organizam a tela. Cards só onde o conteúdo é de fato um objeto independente.
- **Cor como sinal, não como decoração.** A interface é quase toda neutra. A cor aparece para status, ações primárias e alertas. Se tudo é colorido, nada se destaca.
- **Ritmo de ferramenta de trabalho.** Telas que se usam dezenas de vezes por dia: rápidas, previsíveis, com atalhos.

### O que as referências ensinam (sem copiar)

| Referência | O que aproveitar |
|---|---|
| Linear | Hierarquia tipográfica com poucos tamanhos; navegação lateral discreta; menu de comandos |
| Stripe | Números como protagonistas; distinção visual entre estados de valor |
| Shopify Admin | Detalhe do pedido como centro operacional, com ações no contexto |
| Attio | Densidade informacional em listas sem poluição |
| Mercury | Apresentação de saldo e movimentações com calma e confiança |
| Vercel | Consistência de tokens e contenção de cor |

### Proibido

Gradientes decorativos · glassmorphism · emojis na interface · sombras em superfícies estáticas · raios grandes (> 8 px) · ilustrações em estados vazios · ícones sem função · animações de entrada em listas · cards de métricas gigantes com ícones coloridos · cor roxa ou azul genérica de "app de IA" como acento.

---

## 2. Cor

Neutros levemente quentes (papel, não tela fria) e **um acento: petróleo**, um azul-esverdeado escuro. A escolha é deliberada:
- não é o azul genérico de SaaS nem o roxo de produto de IA;
- não compete com o verde de "pago/entregue" nem com o âmbar de "pendente";
- transmite estabilidade, o que importa num produto que lida com dinheiro.

### Tokens — tema claro

| Token | Hex | Uso |
|---|---|---|
| `--bg` | `#FAFAF8` | Fundo da aplicação |
| `--surface` | `#FFFFFF` | Tabelas, painéis, formulários |
| `--surface-subtle` | `#F3F2EF` | Linha selecionada, cabeçalho de grupo, área de totais |
| `--border` | `#E5E3DE` | Divisórias, bordas de input |
| `--border-strong` | `#CFCCC5` | Input em hover, separadores de seção |
| `--text` | `#1B1A17` | Texto principal |
| `--text-muted` | `#66635C` | Rótulos, metadados |
| `--text-faint` | `#97938B` | **Só elementos não textuais** (ícones decorativos, ponto de status neutro) |
| `--accent` | `#0F5A66` | Ação primária, link, foco, item de navegação ativo |
| `--accent-hover` | `#0B4952` | |
| `--accent-subtle` | `#E4EFF0` | Fundo de seleção, destaque suave |
| `--on-accent` | `#FFFFFF` (escuro: `#121211`) | Texto sobre `--accent` e `--danger` |
| `--success` | `#2E7D3A` | Pago, entregue, comprado |
| `--warning` | `#945600` | Aguardando, parcial, previsão vencida |
| `--danger` | `#B3261E` | Erro, ação destrutiva, indisponível |
| `--focus-ring` | `#0F5A66` a 40% | Anel de foco, 2 px |

### Tokens — tema escuro

| Token | Hex |
|---|---|
| `--bg` | `#121211` |
| `--surface` | `#1A1A18` |
| `--surface-subtle` | `#232320` |
| `--border` | `#2E2D2A` |
| `--border-strong` | `#403E3A` |
| `--text` | `#ECEAE5` |
| `--text-muted` | `#A6A29A` |
| `--text-faint` | `#75716A` |
| `--accent` | `#5FB4C2` |
| `--success` | `#6FBF7A` |
| `--warning` | `#E0A245` |
| `--danger` | `#F07167` |

Contraste (medido no protótipo): texto precisa atingir WCAG AA (4,5:1).
- `--text`, `--text-muted`, `--accent` e `--danger` passam em todos os fundos, nos dois temas.
- `--success` e `--warning` passam sobre `--bg`, `--surface` e `--surface-subtle`. Não usar como cor de texto sobre `--accent-subtle`.
- `--text-faint` fica entre 2,6:1 e 3,9:1 e **não pode ser usado em texto**, nem em placeholder.

O tema escuro entra junto com o claro, porque os tokens nascem duplos, mas segue a preferência do sistema por padrão.

---

## 3. Tipografia

**[ABERTO · recomendação] Família: IBM Plex Sans**, com IBM Plex Mono para códigos.

| Opção | Por quê | Contra |
|---|---|---|
| **IBM Plex Sans** (recomendada) | Personalidade sóbria e técnica, distante do visual genérico; algarismos tabulares ótimos; acentuação completa em pt e es; licença OFL | Um pouco mais larga, o que pede atenção em tabelas no mobile |
| Geist | Excelente em interfaces densas | Muito associada à Vercel |
| Inter | Legibilidade comprovada | A escolha padrão de quase todo SaaS e de interfaces geradas por IA, o que vai contra a meta de identidade própria |

Fonte servida pelo próprio app (`next/font`), sem requisição a terceiros.

### Escala

Poucos tamanhos, hierarquia por peso e cor.

| Token | Tamanho / altura | Peso | Uso |
|---|---|---|---|
| `text-xs` | 12 / 16 | 500 | Rótulos de coluna, metadados, badges |
| `text-sm` | 13 / 20 | 400 | Corpo de tabela no desktop, texto auxiliar |
| `text-base` | 14 / 20 | 400 | Corpo padrão no desktop |
| `text-md` | 16 / 24 | 400 | Corpo no mobile, **todo input** (evita o zoom do iOS) |
| `text-lg` | 18 / 26 | 600 | Título de seção |
| `text-xl` | 22 / 28 | 600 | Título de página |
| `text-num-lg` | 28 / 32 | 500 | Valor-chave (saldo do pedido, total da lista) |

- **Algarismos tabulares** (`font-variant-numeric: tabular-nums`) em tudo que é número.
- Pesos usados: 400, 500 e 600. Sem 700 ou mais.
- Número de pedido e SKU em Plex Mono 13 px.

---

## 4. Espaço, forma e elevação

- **Base de 4 px.** Escala: 4, 8, 12, 16, 20, 24, 32, 48. Nada fora dela.
- **Densidade:** desktop compacto (linha de tabela de 40 px); mobile confortável (linha de lista de 56 px, alvo de toque mínimo de 44 px).
- **Raios:** 4 px em inputs, botões e badges; 6 px em popovers e menus; 8 px em dialogs e sheets. Círculo só em avatar.
- **Bordas:** 1 px `--border`. A separação entre seções usa espaço antes de usar borda.
- **Elevação:** superfícies estáticas não têm sombra. Só elementos sobrepostos (popover, menu, dialog, sheet, toast) têm uma única sombra: `0 4px 16px rgb(0 0 0 / 0.08), 0 1px 2px rgb(0 0 0 / 0.06)`.
- **Layout:** largura máxima de conteúdo de 1280 px; formulários com no máximo 640 px.

---

## 5. Iconografia

- **Lucide** (padrão do shadcn), traço 1,5, tamanhos 16 px (tabela e inline) e 20 px (navegação).
- Ícone acompanha texto, exceto em ações universais: buscar, fechar, mais opções, voltar.
- Um ícone por conceito, mapeado num único arquivo (`icons.ts`). Pedido é sempre o mesmo ícone em todo lugar.
- Status não usa ícone: usa ponto de cor + texto (§6).

---

## 6. Status

Status aparece como **ponto de 6 px + rótulo**, não como pílula preenchida. Em listas longas, pílulas coloridas viram ruído.

| Operacional | Cor do ponto | | Financeiro | Cor do ponto |
|---|---|---|---|---|
| Rascunho | `--text-faint` (contorno) | | Pendente | `--text-faint` |
| Aguardando compra | `--warning` | | Parcialmente pago | `--warning` |
| Parcialmente atendido | `--warning` (meio preenchido) | | Pago | `--success` |
| Pronto para entrega | `--accent` | | Estornado | `--text-faint` |
| Entregue | `--success` | | | |
| Cancelado | `--text-faint` + texto riscado no número | | | |

**Estimado × realizado:** o valor estimado aparece em `--text-muted` com o prefixo "≈". O realizado, em `--text`. Nunca em itálico.

**Progresso de quantidade:** frações no formato "3/5", com barra fina de 2 px opcional abaixo, sem porcentagem.

---

## 7. Componentes fundamentais

Base shadcn/ui, adaptada aos tokens. Componentes novos só quando um padrão se repete três vezes.

| Componente | Notas |
|---|---|
| **Button** | `primary` (acento), `secondary` (borda), `ghost`, `destructive`. Alturas: 32 px no desktop, 44 px no mobile. Um único `primary` por tela ou contexto. |
| **Input / Textarea / Select** | Rótulo acima, ajuda abaixo, erro substitui a ajuda. Sem placeholder no lugar de rótulo. |
| **Combobox com criação** | Cliente e produto: busca enquanto digita; a última opção é sempre "Criar '{texto}'". Peça central da criação rápida de pedidos. |
| **MoneyInput** | Prefixo da moeda e entrada estilo caixa registradora (os dígitos entram pela direita: 1 → 0,01). Teclado numérico no mobile. |
| **QuantityStepper** | − / campo / +, alvos de 44 px, aceita digitação direta. |
| **DataTable** | §8. |
| **StatusIndicator** | Ponto + rótulo (§6). |
| **Fraction** | "3/5" com barra opcional. |
| **Sheet** | Bottom sheet no mobile, painel lateral no desktop. Usado para ações rápidas: registrar compra, registrar pagamento, confirmar entrega. |
| **Dialog** | Só para confirmações destrutivas e decisões obrigatórias (ex.: estornar ou manter ao cancelar). |
| **Toast** (Sonner) | Confirmação de ação com "Desfazer" quando a reversão é segura. Canto inferior; acima da barra de navegação no mobile. |
| **EmptyState** | Uma frase sobre o que aparece ali e uma ação primária. Sem ilustração. |
| **CommandMenu** | ⌘K no desktop: buscar cliente ou pedido, "novo pedido", navegar. |

---

## 8. Padrões

### Tabelas e listas
- Cabeçalho fixo, rótulos em `text-xs` e `--text-muted`, sem caixa alta.
- Números alinhados à direita, tabulares. Texto à esquerda.
- A linha inteira é clicável e abre o detalhe. Ações secundárias no menu "⋯" do fim da linha.
- **No mobile, tabelas viram listas** de duas linhas (título e valor principal em cima, metadados e status embaixo). Nada de rolagem horizontal em telas principais.
- Paginação por "carregar mais" (cursor). Contagem total visível.

### Busca e filtros
- Busca sempre visível no topo das listas, com foco por `/` no desktop.
- **Filtros rápidos** como segmentos acima da lista, com contagem (ex.: "Todos 84 · Aguardando compra 12 · Prontos 5 · Com saldo 19"). Cobrem 90% dos usos.
- Filtros avançados num popover, aplicados como chips removíveis.
- O estado de filtros e busca fica na URL.

### Formulários
- Validação ao sair do campo e ao enviar, nunca a cada tecla.
- Mensagens de erro dizem o que fazer ("Informe uma quantidade maior que zero"), não só o que está errado.
- No mobile, o botão de envio fica fixo no rodapé e acima do teclado.
- Mudanças não salvas: aviso ao sair.

### Estados de interface
| Estado | Tratamento |
|---|---|
| Carregando | Skeleton no formato real do conteúdo, só depois de 300 ms (evita piscar) |
| Vazio (primeiro uso) | Explicação de uma frase e a ação para começar |
| Vazio (filtro) | "Nenhum pedido com esses filtros", com ação para limpar os filtros |
| Erro | Mensagem clara, botão "Tentar novamente" e detalhe técnico recolhido |
| Sem conexão | Faixa discreta no topo; ações de escrita desabilitadas com explicação |
| Sucesso | Toast curto; a lista reflete a mudança imediatamente |

### Movimento
- 120 a 180 ms, `ease-out`. Só em mudanças de estado: abrir sheet, expandir linha, toast.
- Sem animação de entrada em listas ou páginas.
- `prefers-reduced-motion` desliga tudo, menos mudanças de opacidade.

### Texto da interface
- pt-BR direto e verbal: "Registrar compra", "Confirmar entrega", "Enviar resumo".
- Sem exclamações, sem emojis, sem "Ops!".
- Valores sempre com moeda; datas relativas até 7 dias ("ontem"), absolutas depois.

---

## 9. Navegação e telas principais

### Navegação
- **Desktop:** barra lateral de 232 px (recolhível) com Painel, Pedidos, Compras, Clientes e Produtos; no rodapé, Configurações e o seletor de organização. Botão "Novo pedido" no topo da barra.
- **Mobile:** barra inferior com Painel, Pedidos, **+** (novo pedido), Compras e Mais (Clientes, Produtos, Configurações).

### Lista de compras — a tela mais importante
Objetivo: em 3 segundos, saber o que falta comprar, quanto e para quem.

- **Cabeçalho do ciclo:** nome, progresso ("18 de 32 produtos comprados"), **estimado × gasto** lado a lado em `text-num-lg`, e quantos produtos estão sem estimativa.
- **Filtros rápidos:** Falta comprar · Parcial · Comprado · Indisponível. Busca por produto ou cliente.
- **Agrupamento** por categoria, com cabeçalho de grupo em `--surface-subtle`.
- **Linha do produto:** nome · **quantidade que falta**, em destaque · fração comprado/necessário · custo estimado · custo efetivo · status. Expandir mostra os pedidos vinculados (cliente, nº, quantidade, alocado).
- **Mobile:** tocar na linha abre o sheet "Registrar compra" com a quantidade que falta já preenchida, custo unitário, moeda (com a taxa sugerida) e confirmar. Uso com uma mão, durante a compra.
- **Desktop:** edição inline de estimativa e registro de compra, com navegação por teclado.
- Imprimir: versão de alto contraste, sem cor, agrupada, com caixas de marcação. CSV com os mesmos campos.

### Novo pedido
- Uma tela só, sem passos.
- Cliente (combobox com criação) → itens (produto com criação, quantidade, preço preenchido pelo sugerido e editável) → desconto, previsão e observação recolhidos em "Mais detalhes" → adiantamento opcional.
- Total fixo no rodapé, com o botão "Confirmar pedido". "Salvar rascunho" fica como ação secundária.
- Ao escolher um produto com sobra disponível: aviso inline "2 unidades disponíveis em sobra — usar?".

### Detalhe do pedido
- Cabeçalho: nº · cliente (link) · status operacional e financeiro · previsão.
- Itens: produto · preço · quantidade · **alocado** · **entregue** (frações).
- Bloco financeiro: total, pago e **saldo** em destaque; lista de pagamentos (adiantamentos identificados).
- Ações em contexto: Confirmar entrega · Registrar pagamento · Enviar resumo · ⋯ (editar, cancelar).
- Histórico: linha do tempo compacta vinda da auditoria.

### Pedidos (lista), Cliente, Produtos
- Pedidos: tabela ou lista com nº, cliente, data, status, total e saldo; filtros rápidos por status e "Com saldo".
- Cliente: saldo devedor em destaque, "Enviar saldo", pedidos e pagamentos.
- Produtos: lista simples; detalhe com pedidos e compras recentes.

### Painel
- **Lista de atenção primeiro** (PRODUCT §8), cada item com ação direta.
- Indicadores numa faixa horizontal compacta: número, rótulo e comparação com o período anterior em texto. Sem cards grandes nem ícones.
- Sem gráficos no MVP. Um gráfico entra quando responder a uma pergunta que os números não respondem.

---

## 10. Validação antes de construir telas

Antes da E3, construir um **protótipo navegável** com dados fictícios realistas de três telas: lista de compras (mobile e desktop), novo pedido (mobile) e detalhe do pedido. O objetivo:
1. aprovar paleta, tipografia e densidade;
2. medir se um pedido sai em menos de 30 segundos no celular;
3. testar a leitura da lista de compras com 40 ou mais produtos.

O resultado ajusta os tokens deste documento, e a partir daí eles viram contrato.

### Estado do protótipo (28/11/2026): aguardando aprovação

Disponível em `/prototipo` no app web, com dados fictícios em memória e as regras de alocação e status de `packages/domain`.

**O que avaliar**
- paleta, tipografia e densidade, nos temas claro e escuro;
- tempo para criar um pedido no celular (o protótipo mostra os segundos ao salvar);
- leitura da lista de compras com 44 produtos.

**Diferenças em relação à §9, a decidir após a avaliação**
- no desktop, o registro de compra abre o painel lateral; a edição inline na tabela não foi feita;
- impressão e CSV da lista não estão no protótipo;
- `Sheet` e `Combobox` foram escritos à mão (com `<dialog>` nativo), não sobre shadcn/ui. Antes da E3, decidir se migram para shadcn/Radix.

---

## 11. Uso de skills de design

Várias skills de design já estão instaladas no ambiente (por exemplo `impeccable`, `taste-skill`, `design-system`). Usar muitas ao mesmo tempo produz direções conflitantes.

**Regra:** **este documento é a fonte de verdade.** Uma skill de crítica e auditoria (recomendação: `impeccable`, nos modos de crítica e auditoria) pode ser usada para revisar telas *contra* este documento, nunca para escolher uma direção nova. Skills de domínio ERP não são usadas, para não puxar o produto nessa direção.
