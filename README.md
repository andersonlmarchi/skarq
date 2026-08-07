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

Quando todas as mensagens de um `run_id` foram recebidas e enriquecidas, `CallbackOrchestrator` consolida os resultados ordenados por `seq` e envia `POST /callback` na plataforma. O lote fica completo quando `received` e `processed` atingem o total esperado do lote.

### Orquestração com a plataforma

Endpoints locais em `src/routes/platform.ts` encapsulam `POST /register` e `POST /burst` da plataforma. Credenciais retornadas no registro ficam em memoria (`PlatformCredentials`) e passam a valer para enrich e callback sem reiniciar o servidor. O burst registra automaticamente o total esperado do lote no `RunManager`.

### Validação por JSON Schema

Contratos de request validados via schema nativo do Fastify antes de entrar no handler, rejeitando payloads inválidos com 400 sem executar lógica de negócio.

## Decisões arquiteturais

Monolito Node.js com Fastify e TypeScript, organizado em camadas: rotas HTTP (`/check`, `/process`), domínio (`RunManager`), worker assíncrono e clientes da plataforma (`enrich`, `callback`, `register`, `burst`). A decisão central foi desacoplar recebimento do processamento: `/process` só valida, deduplica por `run_id + seq`, enfileira e responde rápido (ACK dentro do SLA); enrich e callback rodam fora do ciclo HTTP. O enrich usa semáforo de 3 requisições simultâneas (limite da API) com retry em 429 e 500. O callback dispara quando `received`, `processed` e `expected_total` coincidem, com resultado ordenado por `seq`. Register e burst ficam encapsulados em endpoints locais; credenciais vivem em `PlatformCredentials` (`.env` ou retorno do registro).

## Trade-offs aceitos

Estado e fila in-memory priorizam simplicidade e entrega rápida, mas não sobrevivem a crash do processo e impedem escala horizontal sem refactor. Um único worker consome a fila sequencialmente; o gargalo real do enrich é o semáforo(3), aceitável para 20 SKUs, insuficiente para volumes muito maiores sem fila persistente e múltiplos workers. Callback só é enviado com lote 100% processado, garantindo consistência, porém uma falha permanente em um SKU trava o fechamento do lote. Credenciais em memória após register evitam reiniciar o servidor, mas se perdem no restart. Endpoints locais de orquestração facilitam testes; em produção virariam CLI ou serviço interno sem exposição HTTP.

## Escala (20.000 SKUs)

A separação HTTP → fila → worker → plataforma se mantém; mudam persistência e escala. Fila persistente (Redis/BullMQ ou SQS) e estado em banco (`run_id + seq` como chave) para deduplicação e progresso duráveis. Workers em processo(s) separado(s) do HTTP, com réplicas horizontais; semáforo global de 3 no enrich continua, então o tempo total cresce linearmente (~horas para 20k). Política explícita para falhas parciais (retry, dead-letter, callback parcial ou relatório de itens com erro). Avaliar fragmentar payload do callback se o JSON de 20k itens ficar grande. Logs estruturados, métricas (ACK latency, queue depth, enrich failures) e deploy com URL fixa no lugar de ngrok.

## Melhor execução

Detalhes objetivos da execução de referência: [execucao.md](./execucao.md).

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

### 5. Configurar variáveis de ambiente

```bash
cp .env.example .env
```

Preencha `WEBHOOK_URL` com a URL HTTPS do ngrok (sem barra no final). Reinicie o servidor:

```bash
npm run dev
```

O `.env` na raiz do projeto é carregado automaticamente na subida.

### 6. Fluxo completo via localhost

Com servidor e ngrok ativos:

**Registrar webhook na plataforma:**

```bash
curl -X POST http://127.0.0.1:4000/platform/register \
  -H "content-type: application/json" \
  -d '{"name":"Anderson"}'
```

O sistema usa `WEBHOOK_URL` do `.env` e guarda `cid` e `token` em memoria.

**Solicitar lote:**

```bash
curl -X POST http://127.0.0.1:4000/platform/burst
```

A plataforma passa a enviar as mensagens para `/process`. O sistema registra o total esperado e processa automaticamente (enrich + callback).

**Acompanhar o lote** (substitua pelo `run_id` retornado no burst):

```bash
curl http://127.0.0.1:4000/runs/SEU_RUN_ID/status
```

Resposta exemplo:

```json
{
  "run_id": "...",
  "expected_total": 20,
  "received": 20,
  "processed": 20,
  "duplicate_count": 0,
  "callback_sent": true
}
```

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

| Variável             | Padrão                                      | Descrição                                      |
| -------------------- | ------------------------------------------- | ---------------------------------------------- |
| `PORT`               | `4000`                                      | Porta do servidor HTTP                         |
| `HOST`               | `0.0.0.0`                                   | Host de bind                                   |
| `WEBHOOK_URL`        | vazio                                       | URL publica do ngrok para registro do webhook  |
| `PLATFORM_BASE_URL`  | URL da plataforma                           | Base URL da API externa                        |
| `PLATFORM_CID`       | vazio                                       | Opcional; sobrescrito apos POST /platform/register |
| `PLATFORM_TOKEN`     | vazio                                       | Opcional; sobrescrito apos POST /platform/register |

