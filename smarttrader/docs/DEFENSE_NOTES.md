# SmartTrader — Defense Notes

1. **How do you prevent duplicate holdings for the same stock in one portfolio?**
   `Position` defines a compound unique index `{ portfolioId: 1, symbol: 1 }` and `errorHandler` maps MongoDB error `11000` to `409 Conflict`.
   Code: `server/src/models/Position.js`, `server/src/middlewares/errorHandler.js`

2. **How are authentication (JWT + 2FA) and authorization (401 vs 403) enforced?**
   `401 Unauthorized` is returned on missing/invalid JWT or invalid TOTP code when 2FA is enabled (`/api/auth/2fa/setup`, `/api/auth/2fa/verify`); `403 Forbidden` is returned when an authenticated user accesses another user's portfolio or watchlist (unless `role === 'admin'`).
   Code: `server/src/middlewares/auth.js`, `server/src/utils/totp.js`, `server/src/controllers/authController.js`, `server/src/controllers/positionController.js`

3. **How do you prevent double-charging if a client retries an order request?**
   The client generates a UUID `Idempotency-Key` header per submission; `Order` enforces a sparse unique `{ portfolioId, idempotencyKey }` index and `orderService` returns a `200` replay without mutating balances or positions.
   Code: `server/src/models/Order.js`, `server/src/services/orderService.js`, `client/src/components/OrderTicket.jsx`

4. **Why is `Transaction` separate from `Position`, and where does realized PnL live?**
   `Position` is mutable current state (`quantity`, `avgBuyPrice`), while `Transaction` is an immutable execution ledger storing `realizedPnl` and `fee` as the source of truth for monthly PnL aggregations.
   Code: `server/src/models/Transaction.js`, `server/src/services/analyticsService.js`

5. **What happens if the Python FastAPI AI service is slow or down?**
   `aiClient.js` enforces a 2500ms `AbortController` timeout and catches any timeout/network/HTTP error, returning `{ source: 'fallback', degraded: true, disclaimer }` with HTTP `200` so the Node API stays available.
   Code: `server/src/services/aiClient.js`, `client/src/components/AiBriefCard.jsx`

6. **What are the main production gaps and next trade-offs to address?**
   Multi-document MongoDB sessions (`withTransaction`) for atomic order execution, live external market data instead of paper random-walk ticks, refresh tokens/`HttpOnly` cookies, and live MongoDB Atlas integration tests (unit tests currently mock Mongoose models while `pytest` exercises all FastAPI endpoints).
   Code: `docs/BUILD_LOG.md`, `server/src/services/orderService.js`, `ai-service/tests/test_ai_endpoints.py`
