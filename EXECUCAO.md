# Melhor execução

<p align="center">
  <a href="./README.md"><strong>README</strong></a>
  ·
  <a href="./execucao.md"><strong>Melhor execução</strong></a>
</p>

Registro da execução completa com callback enviado.

## Dados do lote

| Campo | Valor |
| ----- | ----- |
| Data (UTC) | 2026-08-06T20:24:37Z |
| `run_id` | `v4mvjw840ugx3wx55xbv93oc` |
| Total esperado | 20 |
| Recebidas | 20 |
| Processadas | 20 |
| Duplicatas | 1 |
| Callback | enviado |

## Comandos

```bash
curl -X POST http://127.0.0.1:4000/platform/register \
  -H "content-type: application/json" \
  -d '{"name":"Anderson"}'

curl -X POST http://127.0.0.1:4000/platform/burst

curl http://127.0.0.1:4000/runs/v4mvjw840ugx3wx55xbv93oc/status
```

## Status final

```json
{
  "run_id": "v4mvjw840ugx3wx55xbv93oc",
  "expected_total": 20,
  "received": 20,
  "processed": 20,
  "duplicate_count": 1,
  "callback_sent": true
}
```

## Tempo

- Burst solicitado: `2026-08-06T20:24:37.392Z`
- Callback confirmado: ~24 s após o burst (polling a cada 2 s no endpoint de status)

## Observações

- 1 mensagem duplicada tratada (at-least-once); a deduplicação manteve 20 mensagens únicas.
- Enrich com retry em falhas transitórias (500) durante o processamento.
- Relatório detalhado da plataforma (ACK médio, chamadas ao enrich, etc.) gerado após o `POST /callback`.
