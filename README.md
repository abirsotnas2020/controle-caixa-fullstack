# Controle de Caixa para Pequenos Negócios

Template para registrar entradas e saídas do caixa e acompanhar os totais mensais. A interface em React funciona com uma de duas APIs REST equivalentes: Node.js/Express (dados persistidos em arquivo JSON) ou Spring Boot (banco H2 em memória).

![Tela principal](docs/screenshot.png)

## Requisitos

- Node.js 20 ou superior.
- Para a API Spring: Java 17 ou superior e Maven.

## Como executar

Escolha **uma** das APIs e inicie-a em um terminal.

### Opção 1: API Node.js

```bash
cd api-node
npm install
npm start
```

Roda em `http://localhost:3001`. Os dados ficam em `api-node/data/lancamentos.json`. Pode-se definir `PORT` e `DATA_FILE` para alterar a porta e o arquivo.

### Opção 2: API Spring Boot

```bash
cd api-spring
mvn spring-boot:run
```

Roda em `http://localhost:8080`. Os dados do H2 são apagados quando a aplicação é encerrada; use esta opção para demonstração e desenvolvimento.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Abra `http://localhost:5173`. Por padrão, o frontend usa a API Node.js. Para escolher outra API, crie `frontend/.env` com base em `frontend/.env.example`:

```env
# Node.js
VITE_API_URL=http://localhost:3001

# Spring Boot: use esta URL no lugar da anterior
# VITE_API_URL=http://localhost:8080
```

Reinicie o frontend após alterar o `.env`. Para gerar a versão de produção, execute `npm run build` dentro de `frontend/`.

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/lancamentos` | Lista os lançamentos |
| GET | `/api/lancamentos/:id` | Consulta um lançamento |
| POST | `/api/lancamentos` | Cria um lançamento |
| PUT | `/api/lancamentos/:id` | Atualiza um lançamento |
| DELETE | `/api/lancamentos/:id` | Exclui um lançamento |
| GET | `/api/resumo?mes=AAAA-MM` | Totais de entradas, saídas e saldo do mês |

Corpo de criação e atualização:

```json
{"descricao":"Venda no balcão","tipo":"entrada","valor":25.50,"data":"2026-12-30"}
```

`tipo` aceita `entrada` ou `saida`.

## Observações

Este é um template para uso local e aprendizado. Por padrão, as APIs escutam apenas na própria máquina e não possuem autenticação. Antes de disponibilizá-lo na internet, adicione autenticação e restrinja o CORS.

Desenvolvido com auxílio de inteligência artificial.

## Licença

MIT — Copyright (c) 2026 Abir Sotnas Moura Araújo. Veja [LICENSE](LICENSE).
