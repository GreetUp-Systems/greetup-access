# Mapa de componentes · Figma ↔ código

Leia antes de implementar qualquer tela. Cada linha liga um componente do
[Design System](https://www.figma.com/design/WYqT9b0lxW4QhWmjuoPblV) ao código em `@access/ui`.
Componente ainda não implementado é feito na primeira tela que precisar dele, e entra aqui.

## Implementados

### Button · `packages/ui/src/components/button.tsx` (shadcn/ui)

| Figma            | Nó        | Código                                |
| ---------------- | --------- | ------------------------------------- |
| Botão/Primário   | `29:120`  | `<Button variant="primary">` (padrão) |
| Botão/Secundário | `29:238`  | `<Button variant="secondary">`        |
| Botão/Fantasma   | `29:356`  | `<Button variant="ghost">`            |
| Botão/Destrutivo | `29:474`  | `<Button variant="destructive">`      |
| Botão/Inverso    | `130:312` | `<Button variant="inverse">`          |

| Propriedade no Figma                | Prop                                  |
| ----------------------------------- | ------------------------------------- |
| Tamanho = S · M · L                 | `size="s" \| "m" \| "l"` (padrão `m`) |
| Rótulo                              | `children`                            |
| Ícone esquerdo + troca              | `iconLeft` (ícone `lucide-react`)     |
| Ícone direito + troca               | `iconRight`                           |
| Estado = Carregando                 | `loading` (o Arco, na cor do rótulo)  |
| Estado = Desabilitado               | `disabled`                            |
| Estado = Hover · Foco · Pressionado | `hover:`, `focus-visible:`, `active:` |

Regras do Figma: no máximo um Primário por tela; Inverso substitui o Primário sobre imagem, câmera
ou vidro, nunca junto dele; Destrutivo sempre com confirmação. No uso, o Inverso também é a ação
neutra de destaque sobre `bg/canvas` e `bg/surface` ("Entrar" do Cabeçalho do site, "Comprar
ingresso", "Começar a vender", "Mostrar ingresso"), e "Sair" da Conta é Destrutivo sem confirmação:
sair não apaga nada (SPEC-016 §6).

Import: `import { Button } from "@access/ui/components/button"`. Com `asChild`, o filho único (um
link) recebe o visual do botão.

Validado em 04/10/2026, já sobre o shadcn/ui: catálogo em 1440 comparado com Primário, Secundário,
Fantasma, Destrutivo e Inverso no Figma (todos os estados).

### Botão de ícone · `button.tsx` (mesmo componente)

| Figma                                                     | Nó                                      | Código                                                         |
| --------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Botão de ícone/Primário · Secundário · Fantasma · Inverso | `42:63`, `42:124`, `42:197`, `650:5161` | `<Button variant="…" size="icon-s \| icon-m \| icon-l">`       |
| Botão de ícone/Vidro, Forma = Círculo                     | `91:176`                                | `<Button variant="glass" size="icon-glass">`                   |
| Botão de ícone/Vidro, Forma = Sem fundo                   | `91:176`                                | `<Button variant="glass-bare" size="icon-glass">` (na cápsula) |

O ícone vai como filho e o `aria-label` é obrigatório. O Destrutivo (`42:258`) entra quando uma tela
precisar.

### Campo de texto · `field.tsx` + `input.tsx` (shadcn/ui)

| Figma                 | Nó       | Código                                                  |
| --------------------- | -------- | ------------------------------------------------------- |
| Campo de texto        | `44:232` | `<Field>` com `<FieldLabel>`, `<Input>` e ajuda ou erro |
| Tamanho = S · M · L   |          | `<Input size="s" \| "m" \| "l">`                        |
| Texto de ajuda        |          | `<FieldDescription>`                                    |
| Estado = Erro         |          | `aria-invalid` no `Input` + `<FieldError>` (com ícone)  |
| Estado = Desabilitado |          | `disabled` no `Field` e no `Input`                      |

Com ícone (Ícone à esquerda/direita), o campo é o `input-group.tsx` do shadcn/ui: `<InputGroup
size>` com `<InputGroupAddon align="inline-start" | "inline-end">` e `<InputGroupInput>`; a borda e
os estados passam para o grupo. A busca das listas usa S com `size/search-field` (240).

### Lista · `native-select.tsx` (shadcn/ui NativeSelect)

| Figma                                               | Nó                                  | Código                                                                 |
| --------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------- |
| Campo de texto com Ícone à direita = `chevron-down` | `44:232` (`550:16860`, `548:11354`) | `<Field>` com `<FieldLabel>`, `<NativeSelect>` e as opções             |
| Tamanho = S · M · L                                 |                                     | `<NativeSelect size="s" \| "m" \| "l">`                                |
| Texto = "Escolha" (Estado = Padrão)                 |                                     | `<NativeSelectOption value="">`: em `text/tertiary` se for a escolhida |
| Estado = Erro                                       |                                     | `aria-invalid` no `NativeSelect` + `<FieldError>`                      |
| Estado = Desabilitado                               |                                     | `disabled` no `Field` e no `NativeSelect`                              |

A lista nativa do navegador (SPEC-015 R8) com o visual do Campo de texto: Estado, em Seus dados; as
quando o CEP não é encontrado, e os campos do pedido da BlindPay com mais de 12 opções (as outras
escolhas ficam à vista: Opção de resposta). A seta é o `chevron-down` em `icon/secondary`, 16 no
S e 20 no M e no L, e o texto para antes dela. O `className` vai para o invólucro (a largura do
campo); o resto vai para o `<select>`.

### Envio de documento · `document-field.tsx` e `styles/registration.css`

| Figma                                      | Nó        | Código                                                                                  |
| ------------------------------------------ | --------- | --------------------------------------------------------------------------------------- |
| Envio de documento                         | `703:179` | `<DocumentField state shape label formats previewUrl fileName progress error accept …>` |
| Formato = Documento · Selfie · Comprovante |           | `shape="document" \| "selfie" \| "proof"`; "no celular" é a mesma peça na largura menor |
| Formato = Comprovante baixo                |           | `compact`: a moldura mais baixa, quando a pergunta tem outros campos                    |
| Estado = Vazio · Enviando · Enviado · Erro |           | `state="empty" \| "uploading" \| "sent" \| "error"`                                     |
| Guia (Documento, vazio)                    |           | `guide="front" \| "back"`: onde fica cada coisa no documento                            |

Substitui o Envio de arquivo (`253:371`). A imagem sobe com o que já foi enviado (`cover-rising` e
`cover-thread`, da capa do evento) e fica na memória da página; um PDF, ou uma imagem que o navegador não
abre, mostra o nome do arquivo. O `<input type="file">` fica escondido: o botão é o controle, com o nome da
ação e do arquivo, e a moldura aceita um arquivo solto. Quem recebe o arquivo confere tipo e tamanho
(`app/_lib/producer/onboarding-files.ts`): o `accept` não vale para o arquivo solto.

### Código de 6 dígitos · `input-otp.tsx` (shadcn/ui)

As caixas de "Identificação · Código" (`145:1506`, `148:2183`): `<InputOTP>` com `<InputOTPGroup>` e
seis `<InputOTPSlot>`. Aceita colar e o preenchimento automático do sistema.

### Item de lista · `item.tsx` (shadcn/ui)

| Figma                               | Nó       | Código                                                       |
| ----------------------------------- | -------- | ------------------------------------------------------------ |
| Item de lista                       | `66:322` | `<Item>` com `<ItemMedia>`, `<ItemContent>`, `<ItemActions>` |
| Densidade = Confortável · Compacto  |          | `size="comfortable" \| "compact"`                            |
| Título · Subtítulo                  |          | `<ItemTitle>` · `<ItemDescription>`                          |
| Estado = Selecionado · Desabilitado |          | `selected` · `aria-disabled`                                 |
| Mostrar divisor                     |          | `divider`                                                    |

Com `asChild`, o filho (um botão ou link) vira o item, com hover e foco. O ícone e a seta são
`icon/secondary` (no hover a seta fica `icon/primary`; selecionado, os dois `icon/accent`).

Como lista de opções (o tipo de documento em Documentos · 1, `547:10491` e `547:10342`; SPEC-015
R8), o item é um `<label>` com um `<input type="radio">` escondido: Selecionado é a opção marcada,
com o `check` em `<ItemActions>`, e o foco do rádio desenha a borda interna do item
(`has-focus-visible:`). As setas do teclado andam entre as opções, como em qualquer grupo de rádio.

### Janela · `dialog.tsx` (shadcn/ui)

As janelas sobre a película (`148:1945`, `148:2183`, `176:5744`): `<Dialog>` com `<DialogContent>`,
`<DialogHeader>`, `<DialogTitle>` e `<DialogDescription>`. Abaixo de `md` o mesmo diálogo é tela
cheia, e a tela traz a sua Barra superior.

### Toast · `alert.tsx` (shadcn/ui)

| Figma                                              | Nó       | Código                                                             |
| -------------------------------------------------- | -------- | ------------------------------------------------------------------ |
| Toast no fluxo da tela                             | `77:527` | `<Alert tone="…">` com `<AlertTitle>` e `<AlertDescription>`       |
| Tom = Sucesso · Neutro · Destaque · Erro · Atenção |          | `tone="success" \| "neutral" \| "accent" \| "danger" \| "warning"` |
| Mostrar ação                                       |          | `action` (um Fantasma S, no fim da sua linha)                      |
| Mostrar fechar                                     |          | `onClose` (Botão de ícone/Fantasma S no lugar de um ícone de 20)   |

O ícone e a tinta vêm do tom; o título e a mensagem ficam em `text/primary`, que se lê sobre qualquer tinta
(SPEC-018 B2). O toast temporário (Sonner) entra quando uma tela usar.

### Barra superior · `top-bar.tsx` (composição)

| Figma            | Nó       | Código                                            |
| ---------------- | -------- | ------------------------------------------------- |
| Tipo = Navegação | `70:318` | `<TopBar type="navigation" title onBack actions>` |
| Tipo = Marca     | `70:318` | `<TopBar type="brand" actions>`                   |
| Tipo = Modal     | `70:318` | `<TopBar type="modal" title onClose>`             |
| Rolagem = Rolado |          | `scrolled`                                        |

Com `actions="loading"`, um esqueleto ocupa o lugar da cápsula enquanto as ações não são
conhecidas (Header · Sessão carregando, `231:5834`).

### Status · `status.tsx` (estilo do Badge do shadcn/ui)

| Figma               | Nó      | Código                                     |
| ------------------- | ------- | ------------------------------------------ |
| Status              | `46:85` | `<Status status="cancelled" size="s">`     |
| Status = 16 estados |         | `status` (o texto e o ícone vêm do estado) |
| Tamanho = S · M     |         | `size="s" \| "m"`                          |
| Mostrar ícone       |         | `showIcon` (desligar só em tabela densa)   |

O texto é fixo por estado, como diz o componente no Figma. Encerrado (`ended`, neutro, ícone
`calendar-check`) é o evento publicado que já aconteceu; o cancelado usa o Cancelado do ingresso.

### Esqueleto · `skeleton.tsx` (shadcn/ui)

O padrão de esqueleto do Figma (Stat Card · Estado = Carregando, `114:74`; Header · Sessão
carregando, `231:5834`): `<Skeleton>` é um bloco `bg/subtle` que pulsa no lugar do que está
carregando. Tamanho e raio vêm de quem usa e são os da coisa substituída, para nada se mover quando
ela chega; sem medida própria, o esqueleto envolve um texto invisível com o mesmo espaço e tipografia.

### Folha · `drawer.tsx` (shadcn/ui)

As folhas do celular: `<Drawer>` com `<DrawerContent>`, `<DrawerHeader>` e `<DrawerTitle>`; alça
`size/grabber-*`. A "Folha · Escolha do ingresso" (`139:957`) é `floating`: solta da página, a `space/4`
das bordas, com `radius/xl` e sem alça, porque é a barra de compra que cresce.

### Opção de ingresso · `TicketTypeList.tsx` (composição, `apps/web`)

| Figma              | Nó         | Código                                                |
| ------------------ | ---------- | ----------------------------------------------------- |
| Opção de ingresso  | `646:3878` | `role="radio"` dentro de `<TicketTypeList>`           |
| Estado = Escolhida |            | `aria-checked`: `border/accent` e `glass/tint-accent` |
| Estado = Esgotada  |            | `disabled`, com "Esgotado" no lugar do disponível     |

Um cartão por tipo, com o preço em Body/L Strong. Na folha do celular (`139:957`) e no cartão de compra do
desktop (`141:1093`). Na folha, uma lista maior que a tela rola sozinha: quantidade, subtotal e botão ficam
à vista. Os botões do Contador usam `glass/lens`.

### Cartaz · `event-cover.tsx`

| Figma                   | Nó                      | Código                        |
| ----------------------- | ----------------------- | ----------------------------- |
| Cartaz, a arte da marca | `138:322` · `140:931`   | `<EventCover>`                |
| Cartaz com a capa       | `600:3351` · `387:4114` | `<EventCover src={coverUrl}>` |

A arte padrão da capa do evento (SPEC-014 A2), exportada do Figma: tela cheia com esmaecimento no
celular, cartaz de 740 × 440 com `radius/xl` no desktop. Com `src`, a capa do evento, cortada no
centro (SPEC-015 E7): no celular, um cartão 16:9 com `radius/xl` na margem da tela, abaixo da barra
superior e sem esmaecimento; no desktop, o mesmo cartaz. Na página do evento, `<EventPoster>` faz o
cartaz chegar do cartão tocado no site e voltar para ele (`_lib/site/poster-flight.ts`, SPEC-016 S30).

### Pix · `pix.tsx` (composição)

| Figma                                                   | Nó                                     | Código                                                                     |
| ------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- |
| Pix                                                     | `61:678`                               | `<Pix state total description code wait onCopy onRetry retrying refunded>` |
| Estado = Gerando · Aguardando · Copiado · Pago · Falhou | `614:91`, `61:127`, `61:630`, `61:649` | `state="generating" \| "awaiting" \| "copied" \| "received" \| "failed"`   |

Os textos são do estado e da duração da espera (`wait`, SPEC-014 9E e M16) e não se reescrevem. A placa
é a mesma em todos os estados (M14). Gerando já tem o tamanho do cartão com o código. Expirado não
aparece no fluxo (9C.3): um Pix vencido chega como Falhou. O tempo da cotação (Tempo) fica oculto até a
validade do Pix ser medida (A4).

### Placa do QR · `qr-plate.tsx`

`<QrPlate state="loading" | "code" | "received" | "failed" value label>` (`61:266`, `59:366`): sempre
`brand/creme`, em `size/qr-plate`, com o QR em `size/qr`. O código se monta do centro para fora e se fecha
no check ou no alerta; pronto, nunca se mexe. `listening` acende a luz em volta e `entering` monta o
código que já chega com a placa. Serve ao Pix e ao Ingresso.

### Arco · `arch-loader.tsx`

| Figma                            | Nó       | Código                                                       |
| -------------------------------- | -------- | ------------------------------------------------------------ |
| Arco, Tamanho = S · M · L        | `613:41` | `<ArchLoader size="s" \| "m" \| "l">`                        |
| Tom = Sobre escuro · Sobre claro |          | `on="surface" \| "plate"`; `on="button"` usa a cor do rótulo |

A espera do Access. É decorativo: o que se espera vai escrito ao lado. `useWaiting` segura os 200 ms antes
de aparecer e os 400 ms no mínimo; os botões já o usam. Os arcos que se abrem uma vez na confirmação
são `<ArchWave>` (`arch-wave.tsx`, M18).

### Ingresso · `ticket.tsx` (composição)

| Figma                                  | Nó       | Código                                                                     |
| -------------------------------------- | -------- | -------------------------------------------------------------------------- |
| Ingresso                               | `56:409` | `<Ticket state eventName dateTime place ticketTypeName code qrValue>`      |
| Estado = Válido · Emitindo · Cancelado |          | `state="valid" \| "issuing" \| "cancelled"` (`59:161`, `59:325`, `59:486`) |

O Topo usa duas artes exportadas do componente: a luz (`ticket-top.svg`), que estica com a largura,
e os arcos (`ticket-arcs.svg`), no tamanho e no lugar do Figma a partir da borda esquerda. A placa do
QR é sempre `brand/creme` com módulos escuros, em qualquer modo; Emitindo espera com o Arco na placa, e
o código se monta nela quando o ingresso sai. Nas telas de acompanhamento, a coluna
principal do desktop usa `size/content-column` (520).

Cancelado (SPEC-014 9D) põe as duas metades e a perfuração em `border/danger`, tira a luz e os arcos e
troca a placa pelo Carimbo girado 8° (`bg/danger-subtle`, borda `stroke/focus`, Heading/H4): o QR nunca
aparece, mesmo com `qrValue` (M3). Utilizado e Transferido entram com o check-in (SPEC-009) e a
transferência.
É o ingresso do fim da compra (SPEC-014 M27); o de Meus ingressos é o Ingresso com canhoto.

### QR Code · `qr-code.tsx`

`<QrCode value label>`: o QR desenhado no navegador com `qrcode` (SPEC-014 §7), módulos em
`brand/midnight` sobre a placa `brand/creme`. Serve ao Pix e ao ingresso.

### Miniatura · `event-cover.tsx`

`<EventThumbnail src>`: a capa do evento (`coverUrl`, cortada no centro) ou, sem ela, a arte padrão
no tamanho de uma linha (Miniatura, exportada de `150:2252`), `size/thumbnail-s` (56) no celular e
`size/thumbnail-m` (64) a partir de `md`, com `radius/md`. As listas do produtor usam
`size/control-md` (44) e o Próximo evento do Painel, `size/thumbnail-s`, pelo `className`.

### Logo · `logo.tsx`

`<Logo format="horizontal">` ou `format="symbol"` (`3:95`, Versão = Principal), desenhado pelos
limites do nó. O horizontal é SVG em linha: a palavra segue o tema (`text/primary`, SPEC-015 N8) e o
ponto fica `brand/magenta`; os gradientes do símbolo vêm da paleta. O símbolo é o SVG exportado.

Validado em 04/10/2026: catálogo em 1440 comparado no Figma com Botão de ícone/Secundário e Vidro,
Campo de texto, Item de lista, Barra superior e Toast; janela e código nas telas de identificação
(SPEC-014 §5 e §6) em 360 e 1440.

### Avatar · `avatar.tsx` (shadcn/ui)

| Figma               | Nó       | Código                                                            |
| ------------------- | -------- | ----------------------------------------------------------------- |
| Avatar              | `279:11` | `<Avatar size="s \| m \| l">` com `<AvatarFallback>`              |
| Tamanho = S · M · L |          | `size/avatar-s` (32), `size/avatar-m` (40) e `size/avatar-l` (64) |
| Iniciais            |          | o texto do `AvatarFallback` (sem foto no MVP)                     |

### Tendência · `trend.tsx` (estilo do Badge do shadcn/ui)

`<Trend direction="positive | negative | neutral">12%</Trend>` (`279:208`, Variação = Positiva ·
Negativa · Neutra). A seta acompanha a cor, e a direção também é lida pelo leitor de tela.

### Aba de seção · `tabs.tsx` (shadcn/ui)

`<Tabs>`, `<TabsList>`, `<TabsTrigger value count>` e `<TabsContent>` (`283:18`): só a variante de
linha, com a contagem na cápsula e o sublinhado `stroke/indicator` na selecionada. Sem uso desde a 15G,
que passou Eventos para o Controle segmentado.

### Controle segmentado · `segmented-control.tsx` (shadcn/ui Tabs)

| Figma               | Nó        | Código                                                     |
| ------------------- | --------- | ---------------------------------------------------------- |
| Controle segmentado | `154:520` | `<Tabs value onValueChange>` + `<SegmentedControl>`        |
| Opção               |           | `<SegmentedControlItem value>`, a vista em `<TabsContent>` |
| Selecionada = 1 · 2 |           | a lente (`glass/lens` + `glass/rim`), que desliza até ela  |

Duas vistas da mesma lista (Próximos e Anteriores, SPEC-014 M2): é a lista de um Tabs, com a semântica
de abas e as setas do teclado. Ocupa a largura do conteúdo no celular; no desktop, ao lado do título,
`size/segmented-control` (328). Em Eventos são três: À venda, Rascunhos e Encerrados (SPEC-015 C12). Hover segue a Aba de seção; pressionado e foco, a Barra de abas.

### Ingresso com canhoto · `ticket-pass.tsx` (composição)

| Figma                                                           | Nó         | Código                                                                    |
| --------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------- |
| Ingresso com canhoto                                            | `660:652`  | `<TicketPass layout moment when coverUrl title date place stub>`          |
| Formato = Celular · Desktop                                     | `660:135`  | `layout="card"`: em pé no celular, deitado a partir de `md`               |
| Formato = Aberto celular · Aberto desktop                       |            | `layout="open"`                                                           |
| Estado = Hoje (o Quando com a luz)                              |            | `moment="live"`; os outros são `"ahead"`, `"past"` e `"cancelled"`        |
| Canhoto da lista                                                |            | o `stub` de `NextEvent`, em `TicketsScreen.tsx`                           |
| Canhoto do aberto · Com titular, Emitindo, Utilizado, Cancelado |            | `apps/web/app/_components/tickets/TicketStub.tsx`, com a Placa do QR      |
| Trocar titular                                                  | `724:4244` | `apps/web/app/_components/tickets/ChangeHolder.tsx`, com `<HolderInputs>` |

O próximo evento de Meus ingressos e o ingresso aberto (SPEC-014 M20 a M25). A forma, com os dois recortes
do picote, é uma máscara em `styles/tickets.css`; o canhoto tem `size/ticket-stub` (92),
`size/ticket-stub-wide` (248, deitado) ou `size/ticket-stub-open` (328, o mínimo: o do aberto cresce com o
nome do titular). A luz da capa sobre a peça é o
`<CoverTint>` (`event-cover.tsx`), que some em aparelho com pouca memória. Um evento que passou tem a capa
apagada (`cover-past`); um cancelado, o contorno `border/danger`. O carimbo e a placa são do `TicketStub`: o QR
nunca aparece num ingresso cancelado, mesmo com o token (M3). O que vai em `children` fica por cima da peça:
o link que a abre por inteiro (`ticket-open`).

O cartão tocado vira o ingresso aberto por uma transição de tela (`lib/site/ticket-scene.ts`), que nomeia o
corpo e o cartaz só enquanto eles andam.

### Fita de ingresso · `ticket-strip.tsx` (composição)

| Figma             | Nó        | Código                                                   |
| ----------------- | --------- | -------------------------------------------------------- |
| Fita de ingresso  | `661:245` | `<TicketStrip asChild coverUrl title detail count when>` |
| Largura = Celular | `661:227` | uma sobre a outra, em `<TicketPile>`                     |
| Largura = Desktop | `661:236` | três por linha, a capa inteira em cima                   |

Os outros eventos de Próximos (SPEC-014 M20), nas cores da capa. Anteriores (`157:2067`, `157:2232`) não tem
componente: é o `<CoverPoster>` apagado com o nome e o detalhe embaixo.

### Visor, Resultado do leitor e Dica do leitor · `scanner.tsx`

| Figma               | Nó        | Código                                                                                       |
| ------------------- | --------- | -------------------------------------------------------------------------------------------- |
| Visor               | `714:22`  | `<Viewfinder state>`: `waiting` · `checking` · `success` · `warning` · `danger`              |
| Resultado do leitor | `119:447` | `<ScanResult result title description holderName instruction ticket note action leavesInMs>` |
| Estado              |           | Válido `admitted` · Já utilizado `already_used` · Outro evento `other_event`                 |
|                     |           | Inválido `invalid` · Sem conexão `offline` · Porta fechada `closed`                          |
| Dica do leitor      | `123:640` | `<ScanHint>`                                                                                 |

O leitor da Entrada (SPEC-009 §8). O visor usa `size/scanner` (280), encolhe em tela baixa e nunca é
coberto: o lugar do resultado existe sempre (`reader-stage`, `scanner.css`). A cor fica no visor, no círculo
e no título. Verificando e Cancelado saíram do Figma: enquanto confere, quem fala é a dica, e evento
cancelado não tem porta. A janela é o `<DialogDoor>`, sempre no modo escuro.

### Entrada na lista, Contagem por tipo e Ingresso a conferir · `entry.tsx`

| Figma               | Nó       | Código                                                                                     |
| ------------------- | -------- | ------------------------------------------------------------------------------------------ |
| Entrada na lista    | `714:23` | `<EntryItem name code ticketType time isNew>`; com nome, o código vai para a segunda linha |
| Contagem por tipo   | `714:31` | `<TicketTypeCount name count percent>`; sem `percent`, sem a barra                         |
| Ingresso a conferir | `714:57` | `<TicketCheck>` com `<TicketCheckLine label>`                                              |

### Na entrada · `dialog-door.tsx` (shadcn/ui Dialog)

`<DialogDoor from>` (`663:6749`, `663:6769`; depois de lido, `731:8365` e `731:8388`): a tela inteira, sempre no modo claro, que nasce da peça tocada e
volta para ela. Quem a usa é o `TicketDoor` (`apps/web/app/_components/tickets/TicketDoor.tsx`), com um QR por
ingresso (`size/door-code`, 440, no máximo) e a tela acesa (`use-wake-lock.ts`), SPEC-014 M23.

### Carrossel e Ponto de paginação · `carousel.tsx` (shadcn/ui Carousel, embla) e `page-dots.tsx`

| Figma                   | Nó               | Código                                                                          |
| ----------------------- | ---------------- | ------------------------------------------------------------------------------- |
| (sem componente)        |                  | `<Carousel opts onSelectedIndexChange>`, `<CarouselContent>`                    |
|                         |                  | `<CarouselItem>`                                                                |
| Ponto de paginação      | `480:10`         | `<PageDots count current>`; dentro do carrossel, `<CarouselDots>`               |
| Estado = Atual · Padrão | `480:8`, `480:9` | `size/dot-active` × `size/dot` em `text/primary`; `size/dot` em `text/tertiary` |

Desliza entre os canhotos dos ingressos do evento e entre os códigos na entrada (SPEC-014 M22, M23), um por
vez, e anda com as setas do teclado: o carrossel é uma parada do Tab, com o foco de `border/accent`. Os pontos
ficam numa linha com `space/1-5` entre eles e são decorativos: a tela diz qual ingresso está à vista
("Ingresso 1 de 3").

### Progresso · `progress.tsx` (shadcn/ui)

`<Progress value={0..100}>` (`283:19`): vendidos sobre capacidade, `bg/accent` sobre `bg/subtle`.

### Menu da conta e Item de menu · `dropdown-menu.tsx` (shadcn/ui)

| Figma                       | Nó         | Código                                                         |
| --------------------------- | ---------- | -------------------------------------------------------------- |
| Menu da conta               | `365:461`  | `<DropdownMenuContent>` (`w-sidebar` no menu da conta)         |
| Cabeçalho (avatar, nome)    |            | `<DropdownMenuLabel>`                                          |
| Separador                   |            | `<DropdownMenuSeparator>`                                      |
| Item de menu                | `281:312`  | `<DropdownMenuItem>` com ícone Lucide e rótulo                 |
| Estado = Hover · Destrutivo |            | realce do Radix (`data-highlighted`) · `variant="destructive"` |
| Ações do evento             | `410:3081` | `<DropdownMenuContent className="w-menu">` (`size/menu`)       |

Contexto = Painel no sistema do produtor (`AccountMenu`, `apps/web/app/_components/producer`) e
Contexto = Site na moldura do site (`SiteAccountMenu`, `apps/web/app/_components/site`): `365:246`
para quem compra, só com a inicial e o e-mail (S3), e `365:260` para quem também produz, com as
iniciais, o nome público e o e-mail. O menu do site abre abaixo do avatar, alinhado à direita dele.
Na Folha · Conta (`293:2785`) o mesmo Item de menu tem 44 de altura e é um link comum:
`menuItemVariants({ size: "m" })`.

### Barra lateral · `sidebar.tsx` (shadcn/ui Sidebar, recolhível em ícones)

| Figma                               | Nó        | Código                                                       |
| ----------------------------------- | --------- | ------------------------------------------------------------ |
| Barra lateral, Recolhida = Não, Sim | `282:572` | `<SidebarProvider defaultOpen>` com `<Sidebar>` (⌘B, cookie) |
| Topo · Navegação · rodapé           |           | `<SidebarHeader>` · `<SidebarContent>` · `<SidebarFooter>`   |
| Item de navegação                   | `280:289` | `<SidebarMenuButton isActive tooltip>` no `<SidebarMenu>`    |
| Contagem                            |           | `<SidebarMenuBadge>`                                         |
| Conta na barra lateral              | `281:292` | `<SidebarAccountButton initials name email>`                 |
| Botão da barra lateral              | `281:369` | `<SidebarTrigger>`                                           |

A barra é plana, em `bg/surface`, encostada na borda da janela e da altura dela, sem contorno, vidro nem
sombra (SPEC-015 L10). O item escolhido fica em `bg/subtle` com o ícone preenchido (`fill-icons.tsx`). O
Botão da barra lateral (Barra = Aberta · Recolhida) fica na ponta da linha do logo e, com ela recolhida, é uma
aba que sai da borda. Abaixo de
`md` ela não aparece: o celular usa a Barra de abas. O item recolhido ganha
tooltip (`tooltip.tsx`, só no código, como pede a descrição do Item de navegação).

### Barra de abas · `tab-bar.tsx` (composição)

`<TabBar>` com `<TabBarItem selected asChild>` (`73:376` e `73:39`): cápsula de vidro fixa no pé do
celular. A lente é uma peça só, que escorrega até a aba selecionada (`glass.css`); nela, o ícone fica na cor
de destaque e o rótulo em `glass/accent`. Pressionada, só a lente; foco, o anel interno. Ícones sempre preenchidos (`fill-icons.tsx`). O Selo da aba entra quando uma tela usar.
No sistema do produtor, Painel · Eventos · Recebimento; no site (`SiteTabBar`), Início · Ingressos ·
Conta, com `HouseFill`, `TicketFill` e `UserFill` (Mobile · Conta, `300:4512`).

### Conta · `apps/web/app/_components/site/AccountScreen.tsx` (composição)

A lista curta da SPEC-016 S34 (`300:4512`, `300:4244`; quem produz, `391:4135`, `370:13566`), a mesma nas duas
larguras, com `size/account-list` (600): a identidade com o Avatar L e os Arcos da primeira venda ao fundo
(`account-arches`), e os grupos com Meus ingressos, Vender ingressos ou Painel do produtor, e Sair.

### Cabeçalho do site · `apps/web/app/_components/site/SiteHeader.tsx` (composição)

| Figma                                     | Nó         | Código                                                                      |
| ----------------------------------------- | ---------- | --------------------------------------------------------------------------- |
| Cabeçalho do site                         | `316:171`  | `<SiteHeader account onSignIn onSignOut>`, só a partir de `md`              |
| Sessão = Visitante · Comprador · Produtor |            | `account` (`SiteAccount`: visitante, quem compra, quem produz)              |
| Mostrar busca                             |            | sempre: `<SiteSearch>` e `<CityPicker>`; `browse` diz o que fazem na página |
| Mostrar Para produtores                   |            | ainda não existe no código: entra com a 16D (S5)                            |
| Cabeçalho rolado                          | `635:7907` | a cápsula de vidro que aparece quando a página rola                         |
| Header · Sessão carregando                | `231:5834` | `account` carregando: o esqueleto de "Entrar" no fim da coluna              |

O logo leva ao Início; "Entrar" é Inverso M; "Meus ingressos" é Fantasma M com `Ticket`; "Painel do
produtor", Secundário M com `LayoutGrid`; o avatar S num alvo de 44 abre o Menu da conta (Site). No
celular, a página do evento usa a Barra superior/Marca, e a área do comprador, a Barra de abas.

### Rodapé do site · `apps/web/app/_components/site/SiteFooter.tsx` (composição)

`<SiteFooter>` (`316:234`, Formato = Desktop): a marca em `size/footer-brand` (320), as colunas de
links e a base com o crédito dos pagamentos. "Mostrar Access" fica desligado até os termos (S16). O
Formato = Celular entra com `phone`, no Início e no Explorar.

### Busca do site · `search-panel.tsx` e `apps/web/app/_components/site/SiteSearch.tsx`

| Figma                            | Nó                     | Código                                                               |
| -------------------------------- | ---------------------- | -------------------------------------------------------------------- |
| Busca do site                    | `324:195`              | `<SiteSearch query onSearch onCity leaves>`; a cidade, no `children` |
| Busca aberta (desktop · celular) | `635:7103`, `635:7558` | `<SearchPanel>` com `<SearchPanelContent field>`                     |
| Linha do resultado               |                        | `<SearchPanelItem media title detail aside>`, `<SearchPanelIcon>`    |

A pílula cresce até o painel e volta (`data-morph="search"`). O campo é um combobox: guarda o foco e
aponta a linha ativa; o trecho achado fica em `text/accent` (`_lib/site/search-text.ts`).

### Filtro de cidade · `popover.tsx` e `apps/web/app/_components/site/CityPicker.tsx`

`<CityPicker city filters onChoose>` em volta do botão que o abre: no desktop, o `Popover` do
shadcn/ui em vidro (`354:84`, `size/city-panel`); no celular, a folha (`360:16030`). As opções são as
de `option.tsx`, tamanho L, com contagem e marca.

### Filtros · `filter-chip.tsx`, `dialog.tsx` e `apps/web/app/_components/site/FiltersButton.tsx`

| Figma                        | Nó         | Código                                              |
| ---------------------------- | ---------- | --------------------------------------------------- |
| Chip de filtro               | `314:153`  | `<FilterChip selected icon count>` (`aria-pressed`) |
| Janela · Filtros, no desktop | `635:6543` | `<DialogGlassWindow>`, `size/filter-panel`          |
| Folha · Filtros, no celular  | `360:2515` | `<DrawerContent>` com a Barra de ações no fim       |

O alvo do toque do chip tem 44, com 36 à vista. Sobre o vidro, o chip é `glass/lens` com `glass/rim`.

### Datas · `choice-row.tsx` (shadcn/ui Toggle Group)

`<ChoiceRow value onValueChange>` com `<ChoiceRowItem>` (`635:5383`): uma escolha entre poucas, numa
cápsula. A pílula creme (`bg/inverse`) é uma peça só, que desliza até a escolhida.

### Cartão da vitrine · `showcase-card.tsx`

| Figma                      | Nó       | Código                                            |
| -------------------------- | -------- | ------------------------------------------------- |
| Cartão da vitrine          | `314:38` | `<ShowcaseCard title coverUrl date place price>`  |
| Formato = Cartão · Linha   |          | `rowOnPhone`: linha no celular, cartão no desktop |
| Estado = Padrão · Esgotado |          | `price`; `null` é esgotado                        |

Nada fica por cima do cartaz (SPEC-016 S26): a data é um bloco ao lado do título. O cartaz inclina com
o mouse e pega a luz dele (`lib/lean.ts`, `styles/showcase.css`). A grade que os reúne é
`<MotionGrid ids>` (`motion-grid.tsx`): quem fica desliza, quem sai some e quem chega sobe.

### Destaque da vitrine · `poster-deck.tsx`

| Figma               | Nó        | Código                                                        |
| ------------------- | --------- | ------------------------------------------------------------- |
| Destaque da vitrine | `315:120` | `usePosterDeck(count)` com `<PosterDeck deck posters onOpen>` |
| Luz do cartaz       |           | `<PosterLight deck covers>`, atrás do topo da página          |
| Ponto de paginação  | `480:10`  | `<PosterDeckDots deck labels>`, um botão por cartaz           |

Uma posição só move os cartazes e as luzes (`lib/deck.ts`), direto nos elementos: arrastar não
renderiza nada. Os textos ao lado são de `apps/web/app/_components/site/Highlights.tsx`.

### Conta em uso · `CreateProfileScreen.tsx` (composição com o Button)

`<AccountInUse email onLeave>` (`656:13572`, Largura = Desktop · Celular): em Criar perfil, a conta em que a pessoa
entrou e "Usar outra conta". Um e-mail longo quebra a linha, sem corte, porque é ele que diz qual é a conta.

### Cabeçalho do checkout · `apps/web/app/_components/checkout/CheckoutHeader.tsx` (composição)

`<CheckoutHeaderView email onSignIn onAccount>`: o cabeçalho focado do checkout no desktop
(Navegação de `150:2242`), o logo e a conta ("Entrar" ou o e-mail, Fantasma M) (SPEC-016 S20).

### Titulares · `holder-ticket.tsx`, `switch.tsx`, `reservation-time.tsx` e `styles/holders.css`

| Figma                 | Nó       | Código                                                                                    |
| --------------------- | -------- | ----------------------------------------------------------------------------------------- |
| Ingresso do titular   | `722:45` | `<HolderTicket state number name named detail openLabel onOpen>`, os campos no `children` |
| Estado                |          | `state="empty" \| "open" \| "ready"` (Vazio, Preenchendo, Pronto)                         |
| Linha de titular      | `722:51` | `<HolderRow number name detail action>`; a divisória vem sozinha a partir da segunda      |
| Interruptor           | `722:7`  | dentro de `<SwitchOption>` (shadcn/ui Switch): 48 x 28, o botão de 20                     |
| Opção com interruptor | `722:19` | Tipo = Interruptor é `<SwitchOption label description>`; Tipo = Fixa, `<FixedOption>`     |
| Tempo da reserva      | `722:46` | `<ReservationTime seconds total>`; no pedido, `<OrderTime purchase>`                      |

Quem usa cada ingresso (SPEC-019 19B). As telas são `HoldersView.tsx` (`724:3346`, `725:3899`) e
`ReviewView.tsx` (`724:3998`, `725:4397`), com `<OrderSummary>` ao lado no desktop. Na opção com interruptor, a
linha inteira é o botão.

### Saldo e saque · `withdrawal.tsx` (página `734:2` do Figma, "Saldo e saque")

| Figma           | Nó        | Código                                                                                        |
| --------------- | --------- | --------------------------------------------------------------------------------------------- |
| Saldo           | `734:122` | `<BalanceCard label detail destination action>` com `<BigAmount currency amount>`             |
| Destino         |           | `<PixDestination title>`, com `<PixFill>` (Ícone/pix-fill, `734:4`)                           |
| Saque na lista  | `734:178` | `<WithdrawalRow state date amount>`: `paid`, `sending`, `in_review`, `returned`, `unfinished` |
| Dólar digital   | `734:179` | `<DigitalDollar rate>` (`BalanceView.tsx`)                                                    |
| Valor do saque  | `736:174` | `<WithdrawalAmount label hint action destination>`; o erro é `aria-invalid`                   |
| Resumo do saque | `736:175` | `<WithdrawalSummary busy>` com `<WithdrawalSummaryRow term detail main>`                      |
| Arco do saque   | `736:240` | `<StepArch>` com três estados e o `<PixFill>` no `children`                                   |

As telas são `BalanceView.tsx` e `WithdrawScreen.tsx` (`apps/web`, SPEC-011 §7), nas seções "Saldo e saque · Desktop"
(`737:30866`) e "Saldo e saque · Celular" (`737:30867`) da página Produtor.

### Para produtores · `accordion.tsx`, `slider.tsx`, `device.tsx` e `styles/producers.css` (seção `743:6888` do Figma)

| Figma               | Nó        | Código                                                                                       |
| ------------------- | --------- | -------------------------------------------------------------------------------------------- |
| Pergunta            | `316:248` | `<Accordion>` com `<AccordionItem>`, `<AccordionTrigger>` e `<AccordionContent>` (shadcn/ui) |
| Controle deslizante |           | `<Slider label value valueText onValueChange>` (shadcn/ui), um valor só                      |
| Simulação           |           | `<RevenueSimulation terms>` (`apps/web`), com dois `<Slider>`                                |
| Celular             |           | `<Device>`, com a captura no `children`                                                      |
| Arco                |           | `<DeviceArch pieces lit>`: um pedaço por momento da história                                 |

A tela é `ProducersScreen.tsx` (`apps/web`, SPEC-016 §6): `743:6889` no desktop e `743:7229` no celular. O que segue a
rolagem está em `producers.css`; sem suporte do navegador, ou com menos movimento, tudo já está no lugar.

### Participantes · `participant.tsx` e `styles/participants.css` (página `746:33533` do Figma)

| Figma            | Nó          | Código                                                                                            |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------------- |
| Participante     | `746:33603` | `<ParticipantRow initial name email ticketType code purchase entry arrived>`, dentro de um `room` |
| Formato          |             | tabela onde há espaço (`beside`), contato nos outros                                              |
| Entrada          |             | `entry.state`: `hidden` (Antes), `missing` (Não entrou), `entered` (Entrou)                       |
| Busca            |             | `<InputGroup>` arredondado, com "Limpar busca"                                                    |
| Entrada (filtro) |             | `<ChoiceRow size="s">`                                                                            |
| Tipo de ingresso |             | `<DropdownMenu>` com `<DropdownMenuRadioItem>`                                                    |

A tela é `ParticipantsScreen.tsx` e as janelas, `ParticipantWindows.tsx` (`apps/web`, SPEC-012 §6): `747:33516` no desktop e
`747:34489` no celular. O atalho "Participantes" fica no `<SalesCard>` (`678:409`).

### Etapa · `step.tsx` (composição com o Button)

`<Steps>` com `<Step state number title detail action showLine>` (`294:71`):
`state="done" | "current" | "in_progress" | "pending" | "attention" | "error"` (Concluída, Atual, Em
andamento, Pendente, Atenção, Erro). Atenção é o que pede uma resposta do produtor.

### Recebimento · `step-arch.tsx` e `styles/receiving.css`

| Figma               | Nó        | Código                                                                                                                  |
| ------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| Arco das etapas     | `694:182` | `<StepArch states caption>`, com os mesmos estados da Etapa; `showCount={false}` sem o número; `children` no lugar dele |
| Hero do Recebimento |           | `<ReceivingHero steps status title description action>` (`apps/web`)                                                    |
| Enquanto isso       | `696:54`  | `<Meanwhile>` (`ReceivingNext.tsx`): o rascunho mais próximo, ou "Criar evento"                                         |

O arco tem uma parte por etapa e `size/arch-xl` (232) ao lado do texto; em cima dele, `size/arch-l`, ou
`size/arch-m` quando há uma mensagem da BlindPay para ler. O que fica ao lado depende da largura do próprio
cartão: a variante `hero-wide`, dentro de `hero`. A luz da página (`receiving-light`) toma a cor do que a
verificação pede.

Validado em 08/10/2026: catálogo em 1440, nos modos escuro e claro, comparado no Figma com Avatar,
Tendência, Aba de seção, Progresso, Menu da conta (Painel), Item de menu, Barra lateral
(aberta e recolhida), Item de navegação, Conta na barra lateral, Barra de abas (3 e 4 abas) e Etapa.

### Formulários do Recebimento (página `702:2`)

| Figma                                       | Nó        | Código                                                                                            |
| ------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------- |
| Opção de resposta                           | `702:34`  | `<AnswerOption format label icon trailing>` (`answer-option.tsx`), um rádio                       |
| Formato = Bloco · Linha · Pílula            |           | `format="tile" \| "row" \| "pill"`; o grupo, com o erro, é o `<AnswerField>` (`apps/web`)         |
| Barras                                      |           | `<LevelBars level>`: o tamanho de uma faixa perto das outras                                      |
| Resposta em destaque                        | `702:43`  | `<TitleInput>` (`title-field.tsx`): o celular e o CEP                                             |
| Progresso das perguntas                     | `702:260` | `<StepSegments>`, o mesmo de Criar evento, com 8, 6 ou 5 partes                                   |
| Ficha do cadastro                           | `704:173` | `<RegistrationCard title name photoUrl rows files>` (`registration-card.tsx`), decorativa         |
| Linha da conferência                        | `704:174` | `ReviewRow` (`DocumentsScreen.tsx`)                                                               |
| Pergunta (seções `706:20867` e `708:26881`) |           | `<FormFrame>` (`apps/web`): cabeçalho, pergunta, avisos, respostas e a ação; a ficha com `beside` |
| Enviado · Resposta enviada                  |           | `<SentScene>` (`apps/web`), com `<StepArch showCount={false}>`                                    |

A ficha aparece com 880 ou mais de largura útil (`beside`). Entre uma pergunta e outra, a ficha fica e a pergunta
troca (`question-scene.ts`, com o nome `registration-card`). "Voltar", o progresso e "Corrigir" andam no
histórico do navegador, sem empilhar entradas (`useFlowTrail.ts`).

### Área de texto · `textarea.tsx` (shadcn/ui Textarea)

| Figma                 | Nó       | Código                                                     |
| --------------------- | -------- | ---------------------------------------------------------- |
| Área de texto         | `253:93` | `<Field>` com `<FieldLabel>`, `<Textarea>` e ajuda ou erro |
| Estado = Erro         |          | `aria-invalid` no `Textarea` + `<FieldError>`              |
| Estado = Desabilitado |          | `disabled` no `Field` e no `Textarea`                      |

O Campo de texto em várias linhas (a descrição e a política de reembolso do evento, a descrição de um
tipo de ingresso): três linhas de Body/M com `space/3` por `space/4` em volta, 84 de altura, sem
redimensionar. A borda é interna, como o traço do Figma (`inset-ring`), para manter os 84.

### Categoria · `category.tsx` (composição)

| Figma                         | Nó        | Código                                                         |
| ----------------------------- | --------- | -------------------------------------------------------------- |
| Categoria                     | `314:170` | `<Category selected>` com `<CategoryIcon>` e `<CategoryLabel>` |
| Estado = Padrão · Selecionada |           | `selected`                                                     |
| Contagem                      |           | `<CategoryCount>`, só no site                                  |

O ícone Lucide de 24 num círculo de 64 (`space/16`) e o rótulo em Body/S; Selecionada enche o círculo
com `bg/accent`, e o ícone vai a `icon/on-accent`. Com `asChild`, o filho é a categoria: no
site, o botão que filtra. No evento do produtor, a escolha é a Opção de categoria. Rótulos e ícones das nove categorias em
`apps/web/app/_lib/event-categories.ts` (SPEC-015 E2, §5.3).

### Envio da capa · `cover-field.tsx` (composição com o Button)

| Figma                                      | Nó        | Código                                                           |
| ------------------------------------------ | --------- | ---------------------------------------------------------------- |
| Envio da capa                              | `679:511` | `<CoverField state previewUrl incomingUrl progress errorDetail>` |
| Estado = Vazio · Enviando · Enviada · Erro |           | `state="empty" \| "uploading" \| "sent" \| "error"`              |

A capa 16:9 do evento, enviada ao R2, sobre a Arte do evento. Vazio: os arcos da marca, "Arraste a imagem
para cá" (no celular, "Escolha a imagem da capa") e "Escolher imagem". Enviando: a imagem escolhida
(`incomingUrl`) sobe com o que já foi enviado, sob um fio de luz. Enviada: a capa cortada no centro com
"Trocar capa"; a interface não remove a capa (SPEC-015 E7). Erro: `border/danger`, o que houve e "Escolher
outra imagem". O `<input type="file">` fica escondido; no desktop a imagem também pode ser solta sobre o
campo, e o estado é anunciado quando muda. O componente antigo (`378:90`) está marcado como substituído.

### Criar evento · `styles/create-event.css`

Página "Criar evento" (`673:5`), as peças da SPEC-015 15G:

| Figma                        | Nó                       | Código                                                                                              |
| ---------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------- |
| Progresso da criação         | `673:75`                 | `<StepSegments steps current reachable onSelect>` (`step-segments.tsx`)                             |
| Nome do evento               | `673:98`                 | `<TitleField>` (`title-field.tsx`), que cresce com o texto                                          |
| Opção de categoria           | `673:127`                | `<CategoryOption icon label>` (`category-option.tsx`), um rádio                                     |
| Calendário e Dia             | `674:351`, `673:152`     | `<Calendar start end month disabled onDayClick>` (`calendar.tsx`, shadcn/ui sobre react-day-picker) |
| Faixa de horários e Horário  | `674:402`, `673:159`     | `<TimeStrip times value resting>` (`time-strip.tsx`, shadcn/ui Toggle Group)                        |
| Começa e termina             | `674:77`                 | dentro do `<SchedulePicker>` (`apps/web`), com a Faixa e o Calendário                               |
| Lotação                      | `674:448`                | `<NumberStepper value onStep>` (`number-stepper.tsx`)                                               |
| Arte do evento               | `675:214`                | `<EventArt src icon>` (`event-preview.tsx`): a capa ou os arcos com o ícone da categoria            |
| Prévia do evento e sua linha | `675:308`, `675:231`     | `<EventPreview layout="poster" \| "strip">` (`event-preview.tsx`)                                   |
| Tipo de ingresso             | `677:273`                | `<TicketTypeButton>` e, na janela, `<TicketTypePreview>` (`ticket-type.tsx`)                        |
| Adicionar tipo de ingresso   | `677:279`                | `<AddTicketType>` (`ticket-type.tsx`)                                                               |
| Lugares                      | `677:287`                | `<SeatsBar types capacity taken free>` (`ticket-type.tsx`)                                          |
| Onde a capa aparece          | `677:344`                | `<CoverPlaces src>` (`cover-places.tsx`)                                                            |
| Parte do evento              | `677:400`                | `<EventPart icon value detail missing>` (`event-part.tsx`)                                          |
| Publicação e Barra do evento | `678:410`, `678:479`     | `<PublicationCard>`, `<SalesCard>` e as barras do celular (`Publication.tsx`, `apps/web`)           |
| Evento na lista              | `678:561`                | `<EventRows>` (`apps/web`)                                                                          |
| Publicando · No ar           | `683:18611`, `683:18637` | `<PublishScene>` (`apps/web`) com o `<PublishArch>` (`publish-arch.tsx`)                            |

O que ainda não foi respondido aparece como um osso (`bone`), que vira o texto quando a resposta chega
(`born`). Entre uma pergunta e outra, a arte, a pergunta e a ação são nomes de transição próprios
(`event-art`, `event-question`, `event-action`), postos por `apps/web/app/_lib/producer/question-scene.ts`; com
menos movimento pedido, a tela só troca. Em telas com menos de 860 de altura, a Fita sai da pergunta do
calendário, para nada rolar. O que fica ao lado da pergunta ou do evento, e a linha
inteira da lista, dependem do espaço que a página tem de fato, com a barra lateral aberta ou recolhida: a
variante `beside`, dentro de `room`. Sem esse espaço, vale o desenho do celular, em qualquer janela.

### Trilha · `breadcrumb.tsx` (shadcn/ui Breadcrumb)

`<Breadcrumb>`, `<BreadcrumbList>`, `<BreadcrumbItem>`, `<BreadcrumbLink asChild>`,
`<BreadcrumbSeparator>` e `<BreadcrumbPage>`: a Trilha acima do título das páginas do evento
(`586:11098`, `591:12579`), Body/S em `text/tertiary`, o `chevron-right` de 12 e a página em
`text/secondary`. Só no desktop: o celular volta pela Barra superior.

### Sugestões e Opção · `option.tsx`

| Figma         | Nó          | Código                                              |
| ------------- | ----------- | --------------------------------------------------- |
| Sugestões     | `588:12166` | `<OptionList>` (`listbox`)                          |
| Opção (M · L) | `354:83`    | `<Option active size icon count chosen>` (`option`) |

A lista sob um campo de busca (a cidade do evento): `bg/surface`, `border/subtle`, Elevation/2,
`radius/lg` e `space/1`; a opção ativa em `bg/subtle`, 36 de altura. O campo é o combobox
(`apps/web/app/_components/producer/event/CityField.tsx`): guarda o foco, aponta a opção ativa por
`aria-activedescendant` e anda com as setas; Enter escolhe e Esc volta à cidade escolhida.

### Vidro · `styles/glass.css` e `glass.tsx`

A classe `glass` junta superfície, desfoque, sombra e a borda que pega a luz (`Glass/Superfície` e `glass/*`,
seção Vidro `100:2119`); o elemento precisa de `position`. Nenhum componente repete essas propriedades.
`<GlassLens>` entorta o que passa por baixo das bordas da barra, só no Chromium. `<GlassLevel>`, nos layouts
raiz, liga a versão sólida em aparelho com pouca memória; quem pede menos transparência a recebe pelo CSS
(SPEC-018 B7).

### Gráfico de vendas · `apps/web/app/_components/producer/SalesChart.tsx` (composição)

| Figma                       | Nó        | Código                                         |
| --------------------------- | --------- | ---------------------------------------------- |
| Gráfico de vendas           | `626:568` | `<SalesChart summary metric compact arriving>` |
| Período = Dias · Semanas    |           | `summary.period`: 90 dias vão por semana       |
| Largura = Desktop · Celular |           | `compact`                                      |
| Rodapé                      |           | a média e "Ver em tabela", que abre os números |

As contas e os textos ficam em `_lib/producer/sales-chart.ts`. Barra comum em `chart/bar`, a lida em `bg/accent`;
alturas em `size/chart` (300) e `size/chart-compact` (256). `metric` é o número escolhido, Vendas ou Ingressos:
as barras deslizam de um para o outro. `arriving` leva a leitura à barra de hoje quando uma venda chega.

### Painel · `apps/web/app/_components/producer/` (composições, página "Stat Card" `113:7`)

| Figma                           | Nó          | Código                                                                                                  |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------- |
| Número do gráfico               | `643:596`   | `<MetricChoice>` com `<MetricChoiceItem icon label trend currency added>` (`metric-choice.tsx`)         |
| Período                         | `643:597`   | `<ChoiceRow size="s">`                                                                                  |
| Arco de progresso               | `642:412`   | `<ArchProgress size="m \| l \| xl" value reading caption>` (`arch-progress.tsx`); GG é `xl`             |
| Arcos da primeira venda         | `650:12553` | `<OpenArches>` (`open-arches.tsx`) atrás do `<FirstSaleInvitation kind>` e do `<ArchedMessage>` do site |
| Próximo evento                  | `643:552`   | `<NextEventCard paused>`                                                                                |
| Estado = Porta aberta           | `731:1667`  | `<OpenDoorCard event now>`                                                                              |
| Estado = Rascunho               |             | `<DraftCard event notice>`                                                                              |
| Capa · Luz da capa              |             | `<CoverPoster>` e `<CoverLight>` (`event-cover.tsx`)                                                    |
| Etapa da configuração           | `650:12261` | as linhas do `<SetupCard steps>`                                                                        |
| Outros eventos · Últimas vendas | `284:1571`  | `<OtherEventsCard>` e `<RecentSalesCard arrived>`                                                       |

O arco G tem `size/arch-l` (200) no desktop e `size/arch-s` (96) no celular; o M, `size/arch-m` (142). Os
movimentos são de `styles/dashboard.css`: o arco que se enche, os arcos que se abrem, a linha nova e o
"+ R$ 240" de uma venda que chega. As duas fileiras são `dashboard-row`: o cartão do lado desce quando a janela
não tem espaço para os dois. `useLiveSales` relê as vendas a cada 30 s com a página à vista.

### Barra de ações · `action-bar.tsx` (composição)

`<FloatingBar>` (`floating-bar.tsx`): a barra de vidro do celular com um preço ou nome e a sua ação (Barra de
compra `138:1058`, Barra de pagamento `145:1668` e a do ingresso pronto `146:2568`).

`<ActionBar>` (`354:15101`): a barra de vidro das ações no celular, com os botões M dividindo a
largura (uma ação: a principal, Inverso; duas: a secundária à esquerda). Fixa no pé da página do
evento (Publicar evento; Ver página e Copiar link) e no fim das folhas do evento. As folhas do
evento (Tipo de ingresso `594:12889`, Publicar `595:13523`) usam o `Drawer` com `surface="solid"`, com o
Cabeçalho da folha (`354:15055`): título em Heading/H4 e o fechar de 44.

### Janela ou folha · `hooks/use-media-query.ts`

`useMediaQuery(DESKTOP_QUERY)`: o diálogo responsivo do shadcn/ui. A janela do tipo de ingresso é o
`Dialog` no desktop (`594:13318`) e o `Drawer` no celular (`594:12889`), com o mesmo formulário.

## Ícones

Página "Ícones" (`27:2`): os ícones Lucide têm o mesmo nome (`Ícone/ticket` →
`Ticket` de `lucide-react`), traço 1,75, tamanhos `size/icon-sm` (16), `size/icon-md` (20) e
`size/icon-lg` (24). Os `*-fill` são próprios e vão para `fill-icons.tsx`, exportados do Figma com o
preenchimento em `currentColor`, quando a primeira tela precisar: já estão `layout-grid-fill`,
`calendar-fill` e `wallet-fill` (Barra de abas do sistema do produtor) e `house-fill`,
`ticket-fill` e `user-fill` (Barra de abas do site); `qr-code-fill` é o da Entrada (SPEC-009).

## Ainda não implementados

| Figma                     | Nó do conjunto | Variantes                                                                     |
| ------------------------- | -------------- | ----------------------------------------------------------------------------- |
| Botão de ícone/Destrutivo | `42:258`       | Tamanho × Estado                                                              |
| Card                      | `51:358`       | Tipo × Estado × Espaço                                                        |
| Ingresso (restante)       | `56:409`       | Estado (Utilizado, Transferido)                                               |
| Stat Card                 | `114:184`      | Estado × Variação × Tamanho                                                   |
| Resultado do leitor (UX)  | `119:447`      | Estado (Verificando, Válido, Já utilizado, Inválido, Cancelado, Outro evento) |

## Telas

Página "App" (`267:2`): o sistema do produtor, com o Painel e seus estados, Eventos, o Perfil do
produtor, a conta (menu e folha), a barra recolhida e os estados de carregamento, erro e vazio, em
360 e 1440 (o Painel também no modo claro). Os IDs de cada quadro estão na
[SPEC-015](../06-sdd/SPEC-015-web-producer.md) §5.1.

Página "Produtor": Criar perfil, o Recebimento e o Evento (as seis perguntas, o tipo de ingresso, a página
do evento, a edição de uma parte e a publicação), em 360 e 1440. Os IDs
de cada quadro estão na [SPEC-015](../06-sdd/SPEC-015-web-producer.md) §5.2.

Página "Compra" (`138:321`): página do evento, escolher ingresso, identificação (e-mail e código),
revisar pedido, Pix, pagamento confirmado e ingresso pronto, cada uma em 360 e 1440, mais os estados
de borda (indisponível, valor mínimo, esgotou, total mudou, pagamento não concluído, erro de conexão
e entrar). Os IDs de cada quadro estão na [SPEC-014](../06-sdd/SPEC-014-web-purchase.md) §5 e §6.

Página "Site público" (`325:2`): Início, Para produtores, Explorar, a área do comprador (Meus
ingressos, o ingresso e a Conta, de quem compra e de quem também produz), o endereço que não existe
(`686:6830`, `686:6703`) e a proposta da página do
evento com o Cabeçalho do site, em 360 e 1440. Os IDs de cada quadro estão na
[SPEC-016](../06-sdd/SPEC-016-web-public-site.md) §5.1.
