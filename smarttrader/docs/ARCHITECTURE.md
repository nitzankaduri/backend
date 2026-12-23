# SmartTrader — Architecture

## Collections (MongoDB Atlas + Mongoose)
- `users`: accounts, credentials, roles (`user`, `admin`).
- `portfolios`: user portfolios and cash balances.
- `positions`: active holdings per portfolio (unique `{ portfolioId: 1, symbol: 1 }`).
- `orders`: buy/sell order requests and execution status.
- `transactions`: immutable ledger of executed fills and cash movements.
- `watchlists`: symbols tracked per user.
- `priceHistory`: historical OHLCV market candles.
- `news`: financial articles linked to tickers.

## Services & Layer Separation
- **Express (`server/`)**: REST API (`routes` → `controllers` → `services` → `models`), centralized `errorHandler` (`11000` → `409 Conflict`). Planned: `sockets/` (Socket.io) and `jobs/` (node-cron).
- **FastAPI (`ai-service/`)**: isolated Python microservice. Planned: AI/ML risk scoring and LLM trade parsing.
- **React (`client/`)**: SPA (`api`, `components`, `pages`, `store`). Planned: Redux Toolkit state and interactive charts.
