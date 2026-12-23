# יומן בנייה וארכיטקטורה — SmartTrader (S1–S11)

מסמך זה מתעד בצורה מדויקת את כל שלבי הפיתוח של מערכת **SmartTrader**, את ההחלטות ההנדסיות מאחורי כל שכבה, את נקודות הכשל וה-trade-offs, ואת הבדיקות שהורצו בפועל על הדיסק.

---

## שלב S1 — תשתית בסיסית, MongoDB Atlas ומבנה ארכיטקטוני
**קומיט:** `7584096`

### קבצים שנוצרו
- `smarttrader/docs/ARCHITECTURE.md`
- `smarttrader/server/src/config/db.js`
- `smarttrader/server/src/middlewares/errorHandler.js`
- `smarttrader/server/src/app.js`
- שלד התיקיות: `server/src/{config,models,middlewares,services,controllers,routes,sockets,jobs}`, `server/tests/`, `ai-service/`, `client/src/{api,components,pages,store}`.

### מה נבנה ולמה
1. **בחירת MongoDB Atlas + Mongoose (`db.js`)**: החיבור מתבצע דרך משתנה הסביבה `MONGO_URI` בלבד (ללא סיסמאות בקוד). אם `MONGO_URI` חסר או שהחיבור נכשל, נרשם לוג שגיאה ברור והשגיאה נזרקת כדי שהשרת לא יעלה במצב "חצי עובד".
2. **טיפול שגיאות מרוכז (`errorHandler.js`)**: Express middleware שמחובר **בסוף** שרשרת ה-middlewares ב-`app.js`. כאשר MongoDB זורקת שגיאת כפילות אינדקס (`err.code === 11000`), ה-middleware ממפה אותה אוטומטית לתשובת HTTP **`409 Conflict`** עם פרטי השדות הכפולים (`err.keyValue`), במקום להחזיר `500 Internal Server Error` לא ברור.
3. **הפרדה ל-3 שירותים (`ARCHITECTURE.md`)**:
   - `server/` (Node.js + Express + Mongoose) — ליבת ה-REST, אבטחה, עסקאות, Socket.io ו-Cron.
   - `ai-service/` (Python + FastAPI) — מיקרו-שירות מבודד ל-ML/NLP/אופטימיזציה כדי לא לחסום את ה-Event Loop של Node.js.
   - `client/` (React + Vite) — ממשק משתמש נפרד המתקשר דרך HTTP ו-WebSockets.

### אימות שבוצע
- הרצת `node --check` על כל 4 קבצי הבסיס בשרת — עבר ללא שגיאות תחביר.

### Trade-offs ונקודות כשל
- בשלב זה לא בוצע חיבור חי ל-Atlas אלא אימות קוד ותשתית בלבד.

---

## שלב S2 — מודל `Position` ושכבות REST ראשונות
**קומיט:** `7584096`

### קבצים שנוצרו / עודכנו
- `smarttrader/server/src/models/Position.js`
- `smarttrader/server/src/services/positionService.js`
- `smarttrader/server/src/controllers/positionController.js`
- `smarttrader/server/src/routes/positionRoutes.js`
- `smarttrader/server/src/app.js`
- `smarttrader/server/tests/positions.test.js`

### מה נבנה ולמה
1. **אינדקס ייחודי משולב (`Position.js`)**: הוגדר `positionSchema.index({ portfolioId: 1, symbol: 1 }, { unique: true })`. הסיבה: באותו תיק השקעות (`portfolioId`) אסור שיהיו שתי שורות נפרדות לאותה מניה (`symbol`) — קנייה נוספת של אותה מניה צריכה לעדכן את הכמות ואת מחיר הכניסה הממוצע, לא לשכפל רשומה. האינדקס אוכף זאת ברמת בסיס הנתונים עצמו.
2. **הפרדת שכבות (`routes` → `controllers` → `services` → `models`)**:
   - `positionRoutes.js`: מגדיר רק נתיבים (`POST /api/positions`, `GET /api/positions`).
   - `positionController.js`: מטפל רק ב-HTTP (קריאת `req.body`/`req.query`, ולידציה בסיסית של `quantity > 0` ו-`avgBuyPrice >= 0`, והחזרת `201`/`200`/`400`).
   - `positionService.js`: מחזיק את הגישה ל-DB (`createPosition`, `getPositionsByPortfolio`).
3. **זרימת שגיאות**: כל שגיאת DB (כולל `11000`) מועברת דרך `next(err)` אל `errorHandler.js` ומתורגמת ל-`409 Conflict`.

### אימות שבוצע
- בשלב זה בוצעה בדיקת תחביר דרך Node `vm.Script` (`ALL 6 FILES SYNTAX OK`). הרצת Jest עצמה בוצעה החל משלב S3 לאחר התקנת `package.json`.

### Trade-offs ונקודות כשל
- הטסט `positions.test.js` מדמה את `Position.create` בזיכרון (mock) כדי לבדוק את שרשרת Express (`controller` → `service` → `errorHandler` → `409`), ולא מריץ מול MongoDB Atlas חי.

---

## שלב S3 — משתמשים (`User`), תיקים (`Portfolio`), אימות JWT ואכיפת Ownership
**קומיט:** `3bdba68`

### קבצים שנוצרו / עודכנו
- נוצרו: `.gitignore`, `server/package.json`, `server/src/models/User.js`, `server/src/models/Portfolio.js`, `server/src/middlewares/auth.js`, `server/src/controllers/authController.js`, `server/src/routes/authRoutes.js`, `server/src/controllers/portfolioController.js`, `server/src/routes/portfolioRoutes.js`, `server/tests/authOwnership.test.js`.
- עודכנו: `server/src/controllers/positionController.js`, `server/src/routes/positionRoutes.js`, `server/src/app.js`, `server/tests/positions.test.js`.

### מה נבנה ולמה
1. **הצפנת סיסמאות עם `bcryptjs` (`User.js`, `authController.js`)**: לעולם לא שומרים סיסמה גלויה ב-DB. בעת הרשמה הסיסמה מוצפנת עם salt (`bcrypt.hash(password, 10)`) ונשמרת בשדה `passwordHash`. בנוסף, הפונקציה `sanitizeUser` מסירה את `passwordHash` מכל תשובת API כדי למנוע דליפה ללקוח.
2. **יצירת תיק ברירת מחדל אוטומטית בהרשמה**: ב-`POST /api/auth/register` נוצר אוטומטית `Main Portfolio` עם `cashBalance: 100000`. הסיבה: חוויית onboarding חלקה — משתמש חדש יכול מיד לבצע פקודות קנייה בסימולציה בלי צורך בקריאת API נוספת ליצירת תיק ראשון.
3. **ההבדל בין `401 Unauthorized` ל-`403 Forbidden`**:
   - **`401` (`auth.js`)**: אין זהות תקינה — חסר Header `Authorization: Bearer <token>`, הטוקן מזויף או פג תוקף.
   - **`403` (`positionController.js`)**: המשתמש **מזוהה** (יש לו JWT תקין), אבל ניסה לגשת או ליצור פוזיציה ב-`portfolioId` ששייך למשתמש אחר (`portfolio.userId !== req.user.id`).
   - **`404`**: התיק כלל אינו קיים.
   - משתמש עם `role === 'admin'` מורשה לעקוף בדיקת בעלות לצורכי ניהול ובקרה.

### אימות שבוצע
- הורץ `npm test` ב-`smarttrader/server/`: **2 test suites, 5/5 tests passed**:
  - `authOwnership.test.js`: חסימת `GET /api/positions` ללא טוקן (`401`), חסימת משתמש B שניסה `GET` ו-`POST` על תיק של משתמש A (`403`), והרשמה + התחברות תקינות עם יצירת `Main Portfolio` וללא חשיפת `passwordHash`.
  - `positions.test.js`: יצירה תקינה (`201`) וכפילות (`409`) עם JWT תקין.

### Trade-offs ונקודות כשל
- אין עדיין Refresh Tokens, מנגנון ביטול טוקנים (token revocation/blacklist), Rate Limiting או 2FA.

---

## שלב S4 — פקודות (`Order`), עסקאות (`Transaction`) ו-Idempotency
**קומיט:** `9ec51db`

### קבצים שנוצרו / עודכנו
- נוצרו: `server/src/models/Order.js`, `server/src/models/Transaction.js`, `server/src/services/orderService.js`, `server/src/controllers/orderController.js`, `server/src/routes/orderRoutes.js`, `server/tests/orders.test.js`.
- עודכנו: `server/src/app.js`.

### מה נבנה ולמה
1. **למה `Transaction` היא מקור האמת ל-PnL ולא `Position`**:
   - `Position` שומר רק את **המצב הנוכחי המשתנה** (כמות נוכחית ומחיר כניסה ממוצע משוקלל). ברגע שמוכרים חלק מהפוזיציה או את כולה, ההיסטוריה נעלמת ממנו.
   - `Transaction` הוא **יומן בלתי-משתנה (Immutable Ledger)** שמתעד כל ביצוע קנייה/מכירה עם `price`, `fee`, `executedAt` ו-`realizedPnl` (שמחושב במכירה לפי `(price - avgBuyPrice) * quantity - fee`). לכן כל דוח רווח/הפסד ממומש ומיסוי חייב להישען על `Transaction`.
2. **איך עובד `Idempotency-Key` למניעת חיוב כפול**:
   - ברשתות אמיתיות, לחיצה כפולה או retry אחרי timeout עלולים לשלוח את אותה פקודת קנייה פעמיים ולהכפיל את ההורדה מהמזומן.
   - במודל `Order.js` הוגדר אינדקס `{ portfolioId: 1, idempotencyKey: 1 }` עם `{ unique: true, sparse: true }`.
   - ב-`orderService.executeOrder`, אם הגיע Header בשם `Idempotency-Key`, השרת בודק קודם אם כבר קיים `Order` עם אותו צמד `(portfolioId, idempotencyKey)`. אם כן — הוא מחזיר מיד **`200`** עם `{ idempotentReplay: true, order }` **מבלי לגעת שוב ביתרת המזומן או בפוזיציה**.
3. **לוגיקת `buy` ו-`sell`**:
   - ב-`buy`: בדיקה ש-`cashBalance >= quantity * price + fee`, הפחתת יתרה, וחישוב ממוצע כניסה משוקלל אם הפוזיציה כבר קיימת.
   - ב-`sell`: בדיקה שיש מספיק `quantity` בפוזיציה (אחרת `400`), חישוב `realizedPnl`, הפחתת כמות, וזיכוי מזומן (`quantity * price - fee`).

### אימות שבוצע
- הורץ `npm test`: **3 test suites, 8/8 tests passed** (`orders.test.js` אימת: קנייה תקינה שמעדכנת `Position` + `cashBalance` + `Transaction`, שליחה חוזרת עם אותו `Idempotency-Key` שמחזירה `200` בלי להכפיל יתרה או פוזיציה, ומכירה מעבר לכמות הקיימת שנדחית ב-`400`).

### Trade-offs ונקודות כשל
- פקודות `limit` ו-`stop` מדמות כרגע מילוי מיידי במחיר שנשלח (כמו `market`), ללא ספר פקודות ממתינות (pending order book).
- העדכונים על `Portfolio`, `Position`, `Order` ו-`Transaction` אינם עטופים עדיין ב-MongoDB multi-document transaction (`session.withTransaction`), כך שכשל באמצע הריצה עלול להשאיר מצב חלקי עד שיעברו לעבוד מול Replica Set עם sessions.

---

## שלב S5 — רשימות מעקב (`Watchlist`), Aggregation Pipelines ושלדי Socket/Job
**קומיט:** `a995e55`

### קבצים שנוצרו / עודכנו
- נוצרו: `server/src/models/Watchlist.js`, `server/src/services/analyticsService.js`, `server/src/controllers/watchlistController.js`, `server/src/routes/watchlistRoutes.js`, `server/src/controllers/analyticsController.js`, `server/src/routes/analyticsRoutes.js`, `server/src/sockets/priceSocket.js`, `server/src/jobs/alertJob.js`, `server/tests/analytics.test.js`.
- עודכנו: `server/src/app.js`.

### מה נבנה ולמה
1. **CRUD ל-`Watchlists` (`/api/watchlists`)**: כל פעולות היצירה/שליפה/עדכון/מחיקה מוגנות ב-`auth` ובבדיקת בעלות (`404`/`403`, למעט `admin`).
2. **הסבר שלב-אחר-שלב על שני ה-Aggregation Pipelines (`analyticsService.js`)**:
   - **Pipeline 1 — `getPortfolioSummary` (על `Portfolio` + `positions`)**:
     1. `$match`: מסנן את התיק המבוקש לפי `_id`.
     2. `$lookup`: מחבר את קולקציית `positions` לפי `portfolioId`.
     3. `$addFields` (`$map`): מחשב לכל פוזיציה `value = quantity * avgBuyPrice`.
     4. `$addFields` (`$sum` ו-`$add`): מחשב `holdingsValue` (סכום הפוזיציות) ו-`totalValue = cashBalance + holdingsValue`.
     5. `$project`: מחשב לכל מניה `exposurePct = round((value / totalValue) * 100, 2)` עם הגנת `$cond` נגד חלוקה באפס.
   - **Pipeline 2 — `getPnlReport` (על `Transaction`)**:
     1. `$match`: מסנן עסקאות לפי `portfolioId`.
     2. `$facet`: מריץ שני חישובים במעבר אחד על הנתונים:
        - `totals`: `$group` שמסכם `totalFees` ו-`totalRealizedPnl`.
        - `monthly`: `$group` לפי חודש (`$dateToString: '%Y-%m'` על `executedAt`), עם `$cond` שמפריד בין `buyVolume` ל-`sellVolume`, ואז `$sort` עולה לפי חודש ו-`$project` נקי.

### אימות שבוצע
- הורץ `npm test`: **4 test suites, 12/12 tests passed** (`analytics.test.js` אימת `401` ללא טוקן, `403` למשתמש אחר, ואת מבנה ה-stages והפלט של שני ה-pipelines).

### Trade-offs ונקודות כשל
- שווי הפוזיציות (`holdingsValue`) ואחוז החשיפה (`exposurePct`) מתבססים על `avgBuyPrice` כשאין הזנת מחירי שוק חיים — לכן Unrealized PnL אמיתי דורש מחיר שוק עדכני.
- הטסטים בודקים את מבנה ה-pipeline דרך mock ל-`.aggregate()` ולא על מסד נתונים חי.

---

## שלב S6 — מיקרו-שירות FastAPI וחיבור עמיד (Resilient Fallback) מהשרת
**קומיט:** `e63f109`

### קבצים שנוצרו / עודכנו
- נוצרו: `ai-service/requirements.txt`, `ai-service/main.py`, `server/src/services/aiClient.js`, `server/src/controllers/aiController.js`, `server/src/routes/aiRoutes.js`, `server/tests/aiBrief.test.js`.
- עודכנו: `server/src/app.js`.

### מה נבנה ולמה
1. **ארכיטקטורת התקשורת**: הלקוח לעולם לא פונה ישירות ל-`ai-service` לצורך סיכום התיק, אלא פונה אל `GET /api/ai/portfolio-brief?portfolioId=...` ב-Express. השרת אוכף `auth` ו-Ownership, שולף את סיכום התיק דרך `analyticsService`, ושולח POST אל `AI_SERVICE_URL/explain-portfolio` דרך `aiClient.js`.
2. **עמידות לכשלים (`AbortController` + Fallback)**:
   - ב-`aiClient.js` מוגדר timeout קצר של **`2500ms`**.
   - אם שירות ה-Python איטי (למשל cold start ב-Render), נופל, או מחזיר שגיאת HTTP — `aiClient` לא מפיל את ה-API של Express אלא מחזיר תשובת `200` מפורשת עם `{ source: 'fallback', degraded: true, reason, highlights, disclaimer }`.
3. **Baseline ו-Disclaimer**: כל תוצר AI כולל השוואה שקופה ל-baseline (`Buy & Hold` / ממוצע נע), פירוט מגבלות, ו-disclaimer קבוע שזה אינו ייעוץ השקעות.

### אימות שבוצע
- הורץ `npm test` ב-`server/`: **5 test suites, 16/16 tests passed** (`aiBrief.test.js` אימת `401`, `403`, תשובה תקינה מ-`ai-service`, ו-fallback מפורש בעת `AbortError` timeout).
- אומת תחביר `ai-service/main.py` באמצעות `python3 -m py_compile`.

### Trade-offs ונקודות כשל
- בשלב זה עדיין לא הורץ `pytest` חי (הושלם בשלב S10); הבדיקה בצד Express דימתה את `global.fetch`.

---

## שלב S7 — דשבורד React מינימלי ו-OrderTicket עם Idempotency בצד לקוח
**קומיט:** `984d39c`

### קבצים שנוצרו / עודכנו
- `client/package.json`, `client/vite.config.js`, `client/index.html`, `client/src/styles.css`, `client/src/api/client.js`, `client/src/pages/AuthPage.jsx`, `client/src/pages/DashboardPage.jsx`, `client/src/components/{PositionsTable,PerformanceChart,OrderTicket,WatchlistPanel,AiBriefCard}.jsx`, `client/src/App.jsx`, `client/src/main.jsx`.

### מה נבנה ולמה
1. **שכבת API אחידה (`src/api/client.js`)**: מצרפת אוטומטית `Authorization: Bearer <token>` לכל בקשה, ואם מתקבלת תשובת `401` — מוחקת את הטוקן ומעבירה את המשתמש מיד למסך ההתחברות.
2. **איך נשמר Idempotency בצד הלקוח (`OrderTicket.jsx`)**:
   - הטופס יוצר מפתח ייחודי (`crypto.randomUUID()`) ושומר אותו ב-`useRef`.
   - בעת שליחת פקודה המפתח נשלח ב-Header `Idempotency-Key`.
   - אם הבקשה נכשלת בגלל רשת והמשתמש לוחץ שוב **בלי לשנות שדות**, נשלח **אותו מפתח בדיוק** כדי שהשרת ימנע כפילות. רק אחרי הצלחה או שינוי בפרטי הפקודה נוצר מפתח חדש.
3. **UI כהה ונקי**: כרטיסי KPI (מזומנים, שווי פוזיציות, Realized PnL), גרף Recharts חודשי, טבלת פוזיציות, רשימות מעקב וכרטיס `AiBriefCard` המציג תגית צהובה **`Fallback`** כאשר `degraded: true` ותגית ירוקה **`AI Live`** אחרת + disclaimer קבוע.

### אימות שבוצע
- הורץ `npm run build` ב-`smarttrader/client/`: **Vite v6.4.6 בנה 451 מודולים ב-721ms עם 0 שגיאות**.

### Trade-offs ונקודות כשל
- שמירת ה-JWT ב-`localStorage` פשוטה להדגמה אך פגיעה יותר ל-XSS בהשוואה ל-`HttpOnly` cookies.

---

## שלב S8 — AuditLog, תשתיות הרצה (`docker-compose`) והכנה להגנה
**קומיט:** `51f7dd6`

### קבצים שנוצרו / עודכנו
- נוצרו: `server/src/models/AuditLog.js`, `server/.env.example`, `ai-service/.env.example`, `docker-compose.yml`, `docs/DEFENSE_NOTES.md`.
- עודכנו: `server/src/controllers/authController.js`, `server/src/services/orderService.js`, `server/src/controllers/watchlistController.js`.

### מה נבנה ולמה
1. **יומן ביקורת (`AuditLog.js`)**: מתעד פעולות רגישות (`register`, `login`, `order_executed`, `watchlist_changed`) עם `actorId`, `targetType`, `targetId` ו-`metadata`. הפונקציה הסטטית `AuditLog.record()` בודקת ש-`mongoose.connection.readyState === 1` לפני כתיבה, כך שבטסטים מבודדים ללא DB היא לא תוקעת את Jest.
2. **תבניות סביבה ו-Docker (`docker-compose.yml`)**: נוצרו `.env.example` ללא סודות אמיתיים, וקובץ `docker-compose.yml` המריץ את שלושת השירותים (`ai-service`, `server`, `client`) עם `healthcheck` ו-`depends_on: condition: service_healthy`.
3. **מסמך הכנה להגנה (`DEFENSE_NOTES.md`)**: 6 שאלות קשות צפויות להגנה עם תשובה ממוקדת וקישור ישיר לקובץ בקוד.

### אימות שבוצע
- הורץ `npm test` ב-`smarttrader/server/` לאחר שילוב `AuditLog`: **5 test suites, 16/16 tests passed**.
- נבדק אורך `DEFENSE_NOTES.md` (`25 שורות <= 40`).

### Trade-offs ונקודות כשל
- `docker-compose.yml` לא הורץ בפועל בסביבה המקומית (דורש Docker daemon ו-`MONGO_URI` פעיל).

---

## שלב S9 — Time Series (`PriceHistory`), חדשות (`News`), Socket.io ו-`node-cron`
**קומיט:** `ae92df5`

### קבצים שנוצרו / עודכנו
- נוצרו: `server/src/models/PriceHistory.js`, `server/src/models/News.js`, `server/src/server.js`, `server/src/controllers/marketController.js`, `server/src/routes/marketRoutes.js`, `server/tests/marketAlerts.test.js`.
- עודכנו: `server/package.json`, `server/src/models/Watchlist.js`, `server/src/controllers/watchlistController.js`, `server/src/sockets/priceSocket.js`, `server/src/jobs/alertJob.js`, `server/src/app.js`.

### מה נבנה ולמה
1. **MongoDB Time Series Collection (`PriceHistory.js`)**: הוגדר עם `collection: 'priceHistory'` ו-`timeseries: { timeField: 'timestamp', metaField: 'symbol', granularity: 'hours' }`. הסיבה: דחיסה יעילה ושליפת נרות OHLCV מהירה לפי סימול וטווח זמנים.
2. **מודל חדשות (`News.js`)**: שומר כותרת, תקציר, מקור, URL, תאריך פרסום וציוני סנטימנט (`sentimentLabel`: `positive`/`negative`/`neutral`, `sentimentScore`: `-1` עד `1`).
3. **זרימת Socket.io ו-`node-cron` (`server.js`, `priceSocket.js`, `alertJob.js`)**:
   - `server.js` עוטף את `app` ב-`http.createServer(app)` ומחבר אליו `socket.io`.
   - `priceSocket.js` אוסף את כל הסימולים הפעילים מתוך `Watchlist` ו-`Position`, משדר עדכוני `price:update` (paper market stream) ושומר דגימות ב-`PriceHistory`.
   - `alertJob.js` רץ דרך `node-cron` (ברירת מחדל כל דקה `* * * * *` או `ALERT_CRON`), בודק עבור כל פריט `active` ב-Watchlist האם נחצה `targetHigh`, `targetLow` או `abnormalMovePct`, מעדכן `triggeredAt` ו-`status: 'triggered'`, ומשדר התראת `alert:triggered` ב-Socket.io.
4. **נתיבים חדשים**: `GET /api/market/history?symbol=...` ו-`GET /api/news?symbol=...`.

### אימות שבוצע
- הורץ `npm test` ב-`smarttrader/server/`: **6 test suites, 20/20 tests passed** (`marketAlerts.test.js` אימת את הגדרות ה-Time Series, את שליפת `/api/market/history` ו-`/api/news`, ואת הפעלת ההתראה + שמירה + שידור `alert:triggered` ב-`checkPriceAlerts`).

### Trade-offs ונקודות כשל
- מחירי ה-stream מדומים (random walk) לצורך paper trading ולא מחוברים לספק בורסה חיצוני.

---

## שלב S10 — מימוש מלא של 6 רכיבי ה-AI/ML/LLM ומדדי הערכה
**קומיט:** `4ef772d`

### קבצים שנוצרו / עודכנו
- נוצרו: `ai-service/services/{__init__,sentiment,forecasting,anomalies,portfolio_opt,risk_profile,assistant}.py`, `ai-service/tests/test_ai_endpoints.py`.
- עודכנו: `ai-service/requirements.txt`, `ai-service/main.py`.

### מה נבנה ולמה
1. **ניתוח סנטימנט פיננסי (`POST /sentiment/analyze` — `services/sentiment.py`)**:
   - מנסה לטעון `ProsusAI/finbert` מ-HuggingFace כאשר `ENABLE_FINBERT=true`.
   - **Fallback מקומי ברור**: אם אין משקלים/זיכרון/חיבור, עובר אוטומטית ללקסיקון פיננסי מקומי ומחזיר `fallback: true` עם הסבר מפורש.
2. **חיזוי כיוון ו-Backtesting (`POST /forecast` — `services/forecasting.py`)**:
   - מודל `XGBClassifier` (עם fallback ל-`GradientBoostingClassifier` אם `xgboost` לא זמין) על פיצ'רים היסטוריים (תשואה קודמת, ממוצע וסטיית תקן נעים, מומנטום).
   - **איך עובד Walk-Forward Validation**: במקום פיצול אקראי שגורם ל-data leakage מהעתיד, המודל מאומן בכל צעד `idx` אך ורק על העבר (`X[:idx], y[:idx]`) ונבחן על הצעד הבא (`X[idx]`).
   - **מדדי הערכה**:
     - `directional_accuracy`: אחוז הצעדים שבהם כיוון העלייה/ירידה נחזה נכון (`correct / eval_steps`).
     - `strategy_return_pct` מול `buy_and_hold_return_pct`: חישוב תשואה מצטברת **כולל ניכוי עמלות** (`turnover * fee_rate` בכל שינוי פוזיציה).
     - `sharpe_ratio`: מחושב שנתית לפי `(mean(returns) / std(returns)) * sqrt(252)`.
     - שדה `limitations` מפורש שמבהיר את מגבלות החיזוי (חוסר ידיעה על אירועי מאקרו, שונות גבוהה בחלון קצר, התעלמות מ-slippage).
3. **זיהוי חריגות (`POST /anomalies/detect` — `services/anomalies.py`)**:
   - מבוסס `IsolationForest` של scikit-learn על `(price_change_pct, volume)`, מחזיר הסבר טקסטואלי לכל חריגה (קפיצת מחיר / זינוק נפח / שניהם) ומדדי **`precision` ו-`recall`** (`sklearn.metrics`) על תוויות שנשלחו או על סט בדיקה סינתטי דטרמיניסטי.
4. **אופטימיזציית תיק מרקוביץ' (`POST /portfolio/optimize` — `services/portfolio_opt.py`)**:
   - מחשב משקלים אופטימליים ל-`max_sharpe` או `min_variance` באמצעות `scipy.optimize.minimize` (SLSQP תחת אילוץ שסכום המשקלים הוא 1 וכל משקל בין 0 ל-1), ומקבץ מניות בעלות מתאם גבוה (`corr >= 0.7`) לאשכולות (`correlation_clusters`).
5. **סיווג פרופיל סיכון (`POST /risk-profile/classify` — `services/risk_profile.py`)**:
   - ניקוד שקוף (0–100) לפי אופק השקעה, סבילות לירידה (drawdown), ניסיון ומטרה → סיווג ל-`conservative` / `moderate` / `aggressive`.
6. **עוזר פיננסי עם RAG (`POST /assistant/chat` — `services/assistant.py`)**:
   - שולף מידע רלוונטי מתוך נתוני התיק, החדשות ומילון המונחים (glossary) שהועברו, בונה תשובה הנשענת **אך ורק על הנתונים האמיתיים** (ללא הזיות של מספרים), ומוסיף legal disclaimer קבוע.

### אימות שבוצע
- הורץ `PYTHONPATH=. .venv/bin/pytest -v` ב-`smarttrader/ai-service/`: **7/7 tests passed** (בדיקה נפרדת לכל אחד מ-6 ה-endpoints + `/health`).

### Trade-offs ונקודות כשל
- FinBERT דורש `transformers` + `torch` והורדת משקלים כבדים, ולכן ברירת המחדל בסביבה הקלה היא ה-fallback הלקסיקלי.
- העוזר משתמש בשליפה לקסיקלית דטרמיניסטית (ללא קריאה ל-LLM בתשלום) כדי להבטיח אפס הזיות וזמינות מקומית מלאה.

---

## שלב S11 — השלמת Frontend: Redux Toolkit, גרפי נרות, מרכז חדשות וצ'אט AI
**קומיט:** `87eae69`

### קבצים שנוצרו / עודכנו
- נוצרו: `client/src/store/{index,authSlice,portfoliosSlice,marketSlice,watchlistsSlice,newsSlice}.js`, `client/src/api/socket.js`, `client/src/components/{CandlestickChart,RiskProfileQuiz,OptimizationCard,NewsCenter,AssistantChat,TaxSummaryCard}.jsx`.
- עודכנו: `client/package.json`, `client/src/api/client.js`, `client/src/styles.css`, `client/src/main.jsx`, `client/src/App.jsx`, `client/src/pages/DashboardPage.jsx`.

### מה נבנה ולמה
1. **ניהול State מרכזי עם Redux Toolkit (`src/store/`)**:
   - הוגדר `configureStore` ב-`src/store/index.js` וחובר דרך `<Provider>` ב-`main.jsx`.
   - 5 slices ייעודיים: `auth` (התחברות ופרופיל סיכון), `portfolios` (תיקים, פוזיציות, KPI ו-brief), `market` (מחירים חיים מ-Socket.io והיסטוריית נרות), `watchlists` (רשימות מעקב והתראות חיות), ו-`news`.
2. **חיבור Socket.io בזמן אמת (`src/api/socket.js`)**:
   - מאזין ל-`price:update` (מעדכן את ה-store ואת תגית המחיר החי בגרף ובחישוב Unrealized PnL) ול-`alert:triggered` (מציג באנר התראה קופץ הניתן לסגירה בראש הדשבורד).
3. **גרף נרות ואינדיקטורים (`CandlestickChart.jsx`)**:
   - מבוסס **TradingView Lightweight Charts (v4.2.3)**, מציג נרות OHLC מ-`/api/market/history` יחד עם קו אינדיקטור טכני **SMA(5)**.
4. **פאנלים חדשים והצגת ה-Disclaimer**:
   - `RiskProfileQuiz`: שולח שאלון ל-`/risk-profile/classify` ומעדכן את `auth.riskProfile` ב-Redux.
   - `OptimizationCard`: מריץ אופטימיזציית מרקוביץ' ומציג משקלים ואשכולות קורלציה.
   - `NewsCenter`: מציג חדשות עם תגית sentiment צבעונית (`positive`/`negative`/`neutral`).
   - `AssistantChat`: צ'אט מול `/assistant/chat` המציג מקורות (`Sources`) ו**שורת Disclaimer משפטית קבועה וגלויה** בתחתית הכרטיס (בנוסף ל-disclaimer הקבוע ב-`AiBriefCard`).
   - `TaxSummaryCard`: משווה יתרות מזומן בין תיקים ומציג Realized PnL, הערכת Unrealized PnL ועמלות שנתיות.

### אימות שבוצע
- הורץ `npm run build` ב-`smarttrader/client/`: **Vite v6.4.6 בנה 506 מודולים ב-847ms עם 0 שגיאות**.

### Trade-offs ונקודות כשל
- קריאות השאלון, האופטימיזציה והצ'אט פונות ישירות ל-`VITE_AI_URL` (בפרודקשן מומלץ להעביר את כולן דרך Express כ-API Gateway אחיד עם CORS ו-Auth).
- גודל ה-bundle הממוזער הוא ~799 kB (עקב Recharts + Lightweight Charts + Socket.io) וניתן להקטין אותו בהמשך באמצעות code-splitting.

---

## שלב S12 — סגירת קצוות לפני הגנה: 2FA (TOTP), בדיקת עקביות והרצת בדיקות מלאה

### קבצים שנוצרו / עודכנו
- נוצרו: `server/src/utils/totp.js`, `server/tests/twoFactor.test.js`.
- עודכנו: `server/src/models/User.js`, `server/src/models/AuditLog.js`, `server/src/controllers/authController.js`, `server/src/routes/authRoutes.js`, `docs/DEFENSE_NOTES.md`, `docs/BUILD_LOG.md`.

### מה נבנה ולמה
1. **אימות דו-שלבי (2FA / TOTP לפי RFC 6238)**:
   - מומש ב-`server/src/utils/totp.js` בעזרת מודול `crypto` המובנה של Node.js בלבד (ללא תלות חיצונית נוספת): יצירת סוד Base32 (`generateSecret`), הפקת קוד חד-פעמי בן 6 ספרות לחלון של 30 שניות (`generateTotp`), אימות עם סבילות סטיית שעון של ±1 חלון (`verifyTotp`), ובניית URI סטנדרטי לאפליקציות Authenticator (`buildOtpAuthUri`).
   - נוספו שני נתיבים מוגנים ב-`auth`:
     - `POST /api/auth/2fa/setup` — מייצר סוד חדש, שומר ב-`user.twoFactorSecret` (מבלי להפעיל עדיין `twoFactorEnabled`) ומחזיר `{ secret, otpauthUrl }`.
     - `POST /api/auth/2fa/verify` — מאמת קוד מהמשתמש, מפעיל `twoFactorEnabled = true`, מתעד `2fa_enabled` ב-`AuditLog`, ומחזיר משתמש ללא `twoFactorSecret`.
   - ב-`POST /api/auth/login`: אם למשתמש הופעל 2FA, נדרש `totpCode` תקף (אחרת `401 Unauthorized`). משתמשים ללא 2FA וכל הטסטים הקיימים ממשיכים לעבוד ללא שינוי.
2. **בדיקת עקביות לתיעוד**:
   - עודכן `docs/DEFENSE_NOTES.md` (25 שורות) כך שישקף במדויק את מימוש ה-2FA ואת העובדה ש-`pytest` מורץ ועובר על כל 6 ה-endpoints של `ai-service`, ושאין אף נתיב שבור.

### אימות סופי שהורץ בפועל על כל המערכת
- **`smarttrader/server/` (`npm test` — Jest + Supertest)**: **7 test suites passed, 21/21 tests passed** ב-`1.322s` (`twoFactor.test.js`, `marketAlerts.test.js`, `authOwnership.test.js`, `aiBrief.test.js`, `analytics.test.js`, `orders.test.js`, `positions.test.js`).
- **`smarttrader/ai-service/` (`PYTHONPATH=. .venv/bin/pytest -v`)**: **7/7 tests passed** ב-`1.30s` (`test_health`, `test_sentiment_analyze`, `test_forecast_walk_forward_and_backtest`, `test_anomalies_detect_isolation_forest`, `test_portfolio_optimize_markowitz`, `test_risk_profile_classify`, `test_assistant_chat_rag_and_disclaimer`).
- **`smarttrader/client/` (`npm run build` — Vite v6.4.6)**: **506 modules transformed, built in 1.26s, 0 errors**.

### Trade-offs ונקודות כשל
- `twoFactorSecret` נשמר כרגע כשדה מחרוזת במסמך `User` (אם כי מוסר מכל תשובת API); בסביבת ייצור מומלץ להצפין אותו במנוחה (AES-256-GCM עם מפתח KMS) ולהוסיף recovery codes למקרה של אובדן מכשיר.

