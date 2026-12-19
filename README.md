# Quebre minha produção: front

A página onde qualquer pessoa derruba um sistema Java de verdade e assiste aos agentes de IA investigarem ao vivo.

![Tela que pergunta se é deadlock entre threads, com a conversa dos agentes ao lado e os botões para aprovar ou recusar a correção](docs/tela.jpg)

O backend, com os agentes e a loja que quebra, fica em [break-my-prod-api](https://github.com/guifami/break-my-prod-api).

## Arquitetura

As telas só conhecem contratos. Quando o backend está dormindo, as gravações respondem no lugar dele, e o resto do código nem percebe.

```mermaid
flowchart LR
    Telas[features: salas, conversa e decisão] -->|sinais| Estado[state: IncidentStore, ShopMonitor e Playback]
    Estado --> Portas{{IncidentGateway e RecordedIncidents}}
    Estado --> Dominio[domain: incidente, salas e agentes]
    Http[HttpIncidentGateway] -. implementa .-> Portas
    Gravacoes[JsonRecordedIncidents] -. implementa .-> Portas
    Http -->|REST e Server-Sent Events| API[break-my-prod-api]
    Gravacoes --> Arquivo[(recordings.json)]
```

| Pasta | Conteúdo |
|---|---|
| `domain` | Incidente, salas da loja, agentes e o cálculo das diferenças de código |
| `ports` | `IncidentGateway` e `RecordedIncidents`, os contratos com o mundo externo |
| `infrastructure` | Implementações por HTTP e SSE e pelas gravações |
| `state` | O incidente, as métricas da loja e o ritmo da conversa, em signals |
| `ui` | Transição entre as cenas e compartilhamento |
| `features` | Componentes que só recebem dados e emitem eventos |

## Tecnologias

| Tecnologia | Uso |
|---|---|
| Angular 21 com signals | Telas e estado |
| TypeScript | Linguagem |
| RxJS | Eventos que chegam do backend |
| Server-Sent Events | Investigação ao vivo |
| Vitest | Testes e cobertura |
| GitHub Actions e GitHub Pages | Testes e publicação do site |

## Rodar

Precisa de Node 24 e do backend em `http://localhost:8080`.

```bash
npm ci
npm start
```

Abra http://localhost:4200.

## Testes

```bash
npm run test:ci
```

O comando falha se a cobertura ficar abaixo de 100% em instruções, ramos, funções ou linhas.

## Gravações

Enquanto o backend não responde, cada sala toca a gravação de um incidente real. Elas ficam em `public/recordings.json`. Para gravar de novo, com o backend rodando:

```bash
npm run record
```
