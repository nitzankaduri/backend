# SmartTrader Build Log

| Stage | Files Changed | Reason | Trade-off / Failure Point | Verification |
| :--- | :--- | :--- | :--- | :--- |
| Stage 2 | `server/src/models/Position.js`, `server/src/services/positionService.js`, `server/src/controllers/positionController.js`, `server/src/routes/positionRoutes.js`, `server/src/app.js`, `server/tests/positions.test.js` | Aligned `Position` model (`openedAt`, unique `{ portfolioId, symbol }`) and added layered `POST/GET /api/positions` with basic validation and `11000` → `409` mapping. | `positions.test.js` mocks `Position.create` instead of a live MongoDB index, and Jest cannot run until `server/package.json` dependencies are installed. | Syntax checked all 6 JS files via Node `vm.Script` (`ALL 6 FILES SYNTAX OK`); committed and pushed (`7584096`). Jest/Supertest was not executed yet. |
