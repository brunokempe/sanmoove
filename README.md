# SanMoove | Moda e Movimento

Loja virtual da SanMoove: API em Node, loja e painel em React e um UI Kit próprio com a identidade da marca.

## Rodar no computador

Precisa do Node 24 ou mais novo.

```powershell
npm install
Copy-Item .env.example .env
npm run seed:demo
npm run dev
```

Nas próximas vezes, dois cliques em `iniciar-dev.bat` sobem o site e também o caixa Balcão, se a pasta `balcao` estiver ao lado desta.

- Loja: http://localhost:5173
- Painel: http://localhost:5173/admin (acesso em `DEMO_ADMIN_*`, no `.env`)
- UI Kit: http://localhost:5173/ui-kit (só em desenvolvimento)

Sem configurar nada, pagamento e frete são **simulados**, e o botão do Google não aparece. Com `NODE_ENV=production`, a API se recusa a subir com os simuladores.

| Comando                | O que faz                                          |
| ---------------------- | -------------------------------------------------- |
| `npm run check`        | Lint, tipos, testes e build                        |
| `npm run build`        | Gera a loja em `apps/web/dist`                     |
| `npm start`            | Sobe a API, que também entrega a loja já compilada |
| `npm run admin:create` | Cria o acesso ao painel ou troca a senha           |
| `npm run email:test`   | Envia um e-mail de exemplo com os dados do `.env`  |

## Organização

```
packages/
  contracts/   Formatos trocados entre API e loja (zod). Validam os dois lados.
  ui-kit/      Temas, componentes e logo. Não conhece regras nem rotas da loja.
apps/
  api/src/
    domain/          Regras puras: pedido, cupom, frete, estoque, CPF
    application/     Casos de uso e as portas (interfaces) de que eles precisam
    infrastructure/  Implementações das portas: SQLite, Stone, Melhor Envio, arquivos
    presentation/    Rotas HTTP, tratamento de erros e SEO
    main/            Monta tudo (container.ts) e inicia o servidor
  web/src/
    app/       Rotas, cabeçalho, rodapé e página inicial
    features/  Uma pasta por assunto: catálogo, carrinho, finalização, pedidos, painel…
    shared/    Acesso à API, formulários e utilitários
```

As dependências apontam sempre para dentro: `presentation` e `infrastructure` → `application` → `domain`. O ESLint falha se um arquivo quebrar essa regra. Para trocar o banco ou o provedor de pagamento, crie outra implementação da porta e ligue-a em `container.ts`.

### Decisões que valem conhecer

- **Preço e frete são sempre recalculados na API.** O navegador só informa o total que mostrou; se mudou, a compra para e avisa.
- **Na cidade da loja, entrega e retirada são grátis.** Quem decide é a faixa de CEP em "Dados da loja". O nome da cidade vem do ViaCEP e é só informativo: se ele cair, a loja continua vendendo.
- **O estoque é reservado na mesma transação que grava o pedido.** Pedido não pago devolve as peças: Pix em 1 hora, boleto em 6 dias.
- **Vendas fora do site entram pela tela Estoque do painel** (`POST /api/admin/stock/movements`): entrada de mercadoria, venda na loja física, perda e contagem. O lote é gravado inteiro ou não é gravado, nunca deixa o saldo negativo e fica no histórico com quem fez. As vendas e cancelamentos do site mexem no estoque sozinhos e não aparecem nesse histórico.
- **Estoque ligado ao caixa da loja física (Balcão)**, com `BALCAO_URL` e `BALCAO_KEY`. Toda mudança de saldo feita no site entra numa fila pelo próprio banco (gatilho na tabela `variants`, na mesma transação). A cada 30 segundos a API envia a fila e copia o saldo do Balcão, que é o de referência. SKUs com mudança ainda na fila não são sobrescritos, e o que o Balcão recusar (SKU que não existe lá) aparece na tela Estoque para conferir. Peça ativa criada no site é cadastrada sozinha no Balcão, com o saldo do momento; os dados fiscais da NFC-e são preenchidos lá. Depois disso só o estoque é sincronizado: nome e preço são de cada sistema, e peça criada no Balcão não vai para o site. Os SKUs precisam ser iguais nos dois sistemas.
- **O cliente recebe um e-mail por etapa:** pedido recebido (se ainda falta pagar), pedido e pagamento confirmados, separação iniciada e saída para entrega (ou envio, ou pronto para retirada). Um gatilho na tabela `orders` põe o aviso na fila na mesma transação que muda o pedido, e a API envia a cada 10 segundos, com novas tentativas por cerca de 15 horas. Cada aviso sai uma vez por pedido, e a tela do pedido no painel mostra se foi enviado. Com `EMAIL_PROVIDER=fake`, os e-mails viram arquivos HTML em `DATA_DIR/emails`.
- **Quem cria conta recebe um e-mail de boas-vindas**, com senha ou pelo Google, na mesma lógica de fila. Se o envio só for possível mais de 2 dias depois, o aviso é descartado. Na vitrine sem `EMAIL_PROVIDER=smtp`, nada é enviado.
- **O aviso de pagamento não é prova.** Ele só dispara uma consulta à Stone, e vale a resposta dela.
- **O cartão não passa pela loja.** O navegador troca os dados por um código direto com a Stone.
- **Enviar a compra duas vezes não cria dois pedidos**, graças ao `checkoutId`.
- **Comprar sem cadastro continua possível**, com acompanhamento por um link secreto. Quem tem conta vê os pedidos em qualquer aparelho.
- **Entrar com o Google em uma conta que já tinha senha remove a senha antiga.** A loja não confirma e-mails, e só o Google prova quem é o dono do endereço.

## UI Kit

```tsx
import '@sanmoove/ui-kit/styles.css'; // uma vez, na entrada do aplicativo
import { Button, createTheme, lightTheme, ThemeProvider } from '@sanmoove/ui-kit';

const campanha = createTheme({ color: { primary: '#953048' } }, lightTheme);

<ThemeProvider theme={campanha}>
  <Button>Comprar</Button>
</ThemeProvider>;
```

Os componentes só usam variáveis do tema (`--sm-*`), então um tema novo muda tudo o que estiver dentro do `ThemeProvider`. Os testes conferem o contraste AA dos temas `lightTheme`, `nightTheme` e `adminTheme`.

- **Cores:** paleta do manual (`#953048`, `#DE3167`, `#727376`, `#383966`, `#3D4A98`). O rosa tem contraste insuficiente para texto pequeno, por isso fica em áreas grandes e detalhes.
- **Logo:** vetores e gradientes extraídos de `SanMoove.cdr`, não redesenhados.
- **Fonte:** o CDR tem os textos convertidos em curvas, sem o nome da fonte. A Metropolis, de código aberto, foi a mais próxima nas medidas da assinatura "Movimente-se" entre as famílias comparadas. O nome "SANMOOVE" aparece só como desenho. Se a fonte original aparecer, troque em `styles/base.css` e em `font.family` do tema.

## Colocar no ar

1. Defina no servidor as variáveis de `.env.example`, com `NODE_ENV=production`, `HOST=0.0.0.0` e `PUBLIC_URL=https://dominio-da-loja`.
2. **Stone:** `PAYMENT_PROVIDER=stone` e as chaves `STONE_SECRET_KEY` e `STONE_PUBLIC_KEY` (API Pagar.me v5). No painel da Stone, cadastre o webhook `https://dominio-da-loja/api/webhooks/stone` com os eventos `order.paid`, `order.payment_failed` e `order.canceled`.
3. **Frete:** `SHIPPING_PROVIDER=melhor-envio`, `MELHOR_ENVIO_URL=https://melhorenvio.com.br`, o token e um e-mail técnico em `MELHOR_ENVIO_CONTACT`.
4. **Google:** no [Google Cloud](https://console.cloud.google.com/apis/credentials), crie um "ID do cliente OAuth" do tipo "Aplicativo da Web" com a URI de redirecionamento `https://dominio-da-loja/api/account/google/callback`. Preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. Sem eles, o botão do Google não aparece. Para testar no computador, cadastre também `http://localhost:5173/api/account/google/callback`.
5. **E-mails:** `EMAIL_PROVIDER=smtp`, os dados `SMTP_*` do provedor e `EMAIL_FROM`. O domínio do remetente precisa ser verificado no provedor (registros SPF e DKIM no DNS), senão os avisos caem no spam.
6. Suba com o `Dockerfile` ou com `npm ci`, `npm run build` e `npm start`, atrás de um proxy com HTTPS. Em `TRUST_PROXY`, informe quantos proxies ficam à frente (`1` num proxy só).

**Modo vitrine:** com `SALES_OPEN=false`, a loja vai ao ar sem Stone nem Melhor Envio. Catálogo, blog, contas e painel funcionam; carrinho e pedido ficam fechados e a página da peça vira "Comprar pelo WhatsApp" com a peça, o tamanho e a cor na mensagem. Para abrir as vendas, configure os itens 2, 3 e 5 e troque para `true`.

### No Fly.io (configuração em `fly.toml`)

1. Instale o `flyctl`, crie a conta e entre com `fly auth login`.
2. `fly launch --no-deploy --copy-config` e `fly volumes create sanmoove_data --region gru --size 1`.
3. `fly deploy`. O Fly monta a imagem nos servidores dele; não precisa de Docker no computador.
4. Crie o acesso ao painel: `fly ssh console -C "node apps/api/src/main/create-admin.ts"`.
5. Domínio: `fly ips allocate-v4 --shared`, `fly ips allocate-v6`, `fly certs add sanmoove.com` e `fly certs add www.sanmoove.com`. No DNS do Cloudflare, crie os registros que o `fly certs show` pedir, com a nuvem **cinza (somente DNS)**.
6. Segredos, quando houver: `fly secrets set STONE_SECRET_KEY=... STONE_PUBLIC_KEY=...` e os do Melhor Envio e do Google.
7. Crie o acesso ao painel com `npm run admin:create`.

Use hospedagem com **disco permanente** e uma única instância da API. O banco e as fotos ficam em `DATA_DIR`; faça backup dessa pasta.

### Confirmar com a Stone antes de vender

Estes pontos foram escritos a partir da documentação, mas ainda não foram testados com uma conta real:

- A documentação indica `card_token` para contas do tipo Gateway e `card_id` para contas PSP. Confirme o tipo da conta da loja; se for PSP, o ajuste é em `stone-gateway.ts`.
- A posição de `billing_address` junto do `card_token` não aparece nos exemplos oficiais.
- O token do Melhor Envio dura 30 dias. A renovação automática ainda não existe: troque o token antes do prazo.
