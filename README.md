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

Recebimento HTTP e processamento assíncrono ficam separados. Mensagens novas entram em `MessageQueue` (`src/worker/message-queue.ts`); `MessageProcessor` (`src/worker/processor.ts`) consome a fila fora do ciclo de request e consulta o serviço de enrich.

### Cliente de enrich

`EnrichClient` (`src/platform/enrich-client.ts`) chama `GET /enrich/:sku` com headers `x-cid` e `x-token`. Um semáforo limita a 3 requisições simultâneas; respostas `429` respeitam `retry-after` e `500` usam backoff exponencial. Resultados ficam no `RunManager` por `run_id` e `seq`.

### Callback automático

Quando todas as mensagens de um `run_id` foram recebidas e enriquecidas, `CallbackOrchestrator` consolida os resultados ordenados por `seq` e envia `POST /callback` na plataforma. O lote fica completo quando `received` e `processed` atingem o total esperado do lote. O endpoint local `POST /runs/:run_id/expect-total` registra esse total para testes; na orquestração com burst, o valor virá da resposta do lote.

### Validação por JSON Schema

Contratos de request validados via schema nativo do Fastify antes de entrar no handler, rejeitando payloads inválidos com 400 sem executar lógica de negócio.

## Como rodar

Requisito: Node.js 20 ou superior.

### 1. Instalar dependências e subir o servidor

```bash
npm install
npm run dev
```

O servidor sobe em `http://localhost:4000`. Valide:

```bash
curl http://localhost:4000/health
```

### 2. Instalar o ngrok

No Ubuntu, via Snap:

```bash
sudo snap install ngrok
```

Alternativa via repositório oficial:

```bash
curl -sSL https://ngrok-agent.s3.amazonaws.com/ngrok.asc \
  | sudo tee /etc/apt/trusted.gpg.d/ngrok.asc >/dev/null \
  && echo "deb https://ngrok-agent.s3.amazonaws.com buster main" \
  | sudo tee /etc/apt/sources.list.d/ngrok.list \
  && sudo apt update \
  && sudo apt install ngrok
```

### 3. Criar conta e autenticar no ngrok

1. Crie uma conta em [https://ngrok.com](https://ngrok.com)
2. No dashboard, copie o authtoken
3. Autentique localmente:

```bash
ngrok config add-authtoken SEU_AUTHTOKEN
```

### 4. Expor o serviço publicamente

Com o servidor rodando na porta 4000, em outro terminal:

```bash
ngrok http 4000
```

O ngrok exibirá uma URL HTTPS pública, por exemplo `https://xxxx.ngrok-free.dev`. Use essa URL **sem barra no final** como base do webhook.

### 5. Registrar webhook e obter `cid` e `token`

Com o servidor e o ngrok ativos, registre o webhook na plataforma:

```bash
curl -X POST https://pedmais-bot-interview-1014944555984.us-central1.run.app/register \
  -H "content-type: application/json" \
  -d '{
    "name": "Seu Nome",
    "webhook": "https://xxxx.ngrok-free.dev"
  }'
```

Durante o registro, a plataforma chama `POST /check` no seu serviço. A resposta deve devolver o mesmo `token` recebido.

Resposta esperada:

```json
{
  "cid": "clx...",
  "token": "a3f9..."
}
```

Guarde `cid` e `token` para as chamadas à plataforma (enrich, burst e callback).

### 6. Configurar variáveis de ambiente

```bash
cp .env.example .env
```

Preencha `PLATFORM_CID` e `PLATFORM_TOKEN` no `.env` com os valores do registro e reinicie o servidor:

```bash
npm run dev
```

O `.env` na raiz do projeto e carregado automaticamente na subida.

### Testar enrich via localhost

Com o `.env` preenchido e o servidor rodando:

```bash
curl -X POST http://127.0.0.1:4000/process \
  -H "content-type: application/json" \
  -d '{"run_id":"run-1","seq":0,"sku":"sku-001"}'
```

O worker usa `PLATFORM_CID` e `PLATFORM_TOKEN` do `.env` nos headers do enrich. No log, espere `Mensagem enfileirada` seguido de `SKU enriquecido`.

### Testar callback via localhost

Defina o total esperado do lote e envie as mensagens:

```bash
curl -X POST http://127.0.0.1:4000/runs/run-1/expect-total \
  -H "content-type: application/json" \
  -d '{"total":1}'

curl -X POST http://127.0.0.1:4000/process \
  -H "content-type: application/json" \
  -d '{"run_id":"run-1","seq":0,"sku":"sku-001"}'
```

Quando todas as mensagens do lote forem enriquecidas, o log deve exibir `Callback enviado`.

### Validar endpoints do webhook

```bash
curl -X POST http://localhost:4000/check \
  -H "content-type: application/json" \
  -d '{"token":"abc123"}'

curl -X POST http://localhost:4000/process \
  -H "content-type: application/json" \
  -d '{"run_id":"run-1","seq":0,"sku":"sku-001"}'
```

### Build e execução local compilada

```bash
npm run build
npm start
```

### Variáveis de ambiente

| Variável             | Padrão                                      | Descrição                           |
| -------------------- | ------------------------------------------- | ----------------------------------- |
| `PORT`               | `4000`                                      | Porta do servidor HTTP              |
| `HOST`               | `0.0.0.0`                                   | Host de bind                        |
| `PLATFORM_BASE_URL`  | URL da plataforma                           | Base URL da API externa             |
| `PLATFORM_CID`       | vazio                                       | Identificador retornado no registro |
| `PLATFORM_TOKEN`     | vazio                                       | Token retornado no registro         |

