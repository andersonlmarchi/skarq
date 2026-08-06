# skarq

Serviço de integração que recebe lotes de SKUs via webhook, enriquece os dados consultando uma API externa e devolve o resultado consolidado para a plataforma.

## Decisões técnicas

### Fastify

Escolhido como framework HTTP por ser minimalista (sem impor estrutura de módulos como NestJS), performático e adequado ao SLA de ACK de 600 ms exigido pelo contrato de integração. A API é próxima ao Express, com plugins e validação por schema nos endpoints do webhook.

### TypeScript

Tipagem estática nos contratos de integração (`/check`, `/process`, `/callback`) reduz erros de formato e facilita a evolução incremental do código.

### Node.js >= 20

Versão mínima alinhada ao runtime LTS, com suporte nativo a `fetch` e recursos modernos do ECMAScript usados pelo TypeScript (`ES2022`).

### Estrutura inicial

Separação entre `app.ts` (configuração do Fastify e rotas) e `index.ts` (bootstrap e listen) para manter o ponto de entrada enxuto conforme novas rotas e serviços forem adicionados.

### Webhook (`/check` e `/process`)

Rotas organizadas como plugins Fastify em `src/routes/`, com tipos em `src/domain/types.ts`. O `/check` valida o handshake devolvendo o token recebido. O `/process` valida o payload, registra a mensagem no estado do lote, enfileira para processamento e responde imediatamente, sem I/O externo, para manter o ACK dentro do SLA de 600 ms.

### Estado por `run_id` e deduplicação

`RunManager` in-memory (`src/domain/run-manager.ts`) agrupa mensagens por `run_id`, indexadas por `seq`. A entrega é at-least-once: reenvios com o mesmo `run_id + seq` retornam 200 sem registrar novamente.

### Fila in-memory e worker

Recebimento HTTP e processamento assíncrono ficam separados. Mensagens novas entram em `MessageQueue` (`src/worker/message-queue.ts`); `MessageProcessor` (`src/worker/processor.ts`) consome a fila fora do ciclo de request, permitindo enriquecimento posterior sem impactar o ACK.

### Validação por JSON Schema

Contratos de request validados via schema nativo do Fastify antes de entrar no handler, rejeitando payloads inválidos com 400 sem executar lógica de negócio.

## Como rodar

Requisito: Node.js 20 ou superior.

```bash
npm install
npm run dev
```

O servidor sobe em `http://localhost:4000`. Para validar:

```bash
curl http://localhost:4000/health
```

Validar os endpoints do webhook:

```bash
curl -X POST http://localhost:4000/check \
  -H "content-type: application/json" \
  -d '{"token":"abc123"}'

curl -X POST http://localhost:4000/process \
  -H "content-type: application/json" \
  -d '{"run_id":"run-1","seq":0,"sku":"sku-001"}'
```

Build e execução em produção local:

```bash
npm run build
npm start
```

Para expor publicamente (necessário para receber webhooks):

```bash
ngrok http 4000
```

Variáveis de ambiente opcionais:


| Variável | Padrão    | Descrição              |
| -------- | --------- | ---------------------- |
| `PORT`   | `4000`    | Porta do servidor HTTP |
| `HOST`   | `0.0.0.0` | Host de bind           |


