# skarq

Serviço de integração que recebe lotes de SKUs via webhook, enriquece os dados consultando uma API externa e devolve o resultado consolidado para a plataforma.

## Decisões técnicas

### Fastify

Escolhido como framework HTTP por ser minimalista (sem impor estrutura de módulos como NestJS), performático e adequado ao SLA de ACK de 600 ms exigido pelo contrato de integração. A API é próxima ao Express, com plugins e validação por schema quando necessário nas fases seguintes.

### TypeScript

Tipagem estática nos contratos de integração (`/check`, `/process`, `/callback`) reduz erros de formato e facilita a evolução incremental do código.

### Node.js >= 20

Versão mínima alinhada ao runtime LTS, com suporte nativo a `fetch` e recursos modernos do ECMAScript usados pelo TypeScript (`ES2022`).

### Estrutura inicial

Separação entre `app.ts` (configuração do Fastify e rotas) e `index.ts` (bootstrap e listen) para manter o ponto de entrada enxuto conforme novas rotas e serviços forem adicionados.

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


