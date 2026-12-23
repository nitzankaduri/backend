const request = require('supertest');
const PriceHistory = require('../src/models/PriceHistory');
const News = require('../src/models/News');
const Watchlist = require('../src/models/Watchlist');
const { checkPriceAlerts } = require('../src/jobs/alertJob');
const app = require('../src/app');

describe('Time-Series PriceHistory, News & AlertJob', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('PriceHistory model defines MongoDB Time Series collection options', () => {
    expect(PriceHistory.schema.options.collection).toBe('priceHistory');
    expect(PriceHistory.schema.options.timeseries).toEqual({
      timeField: 'timestamp',
      metaField: 'symbol',
      granularity: 'hours',
    });
  });

  test('GET /api/market/history validates symbol and returns candles', async () => {
    const badRes = await request(app).get('/api/market/history');
    expect(badRes.statusCode).toBe(400);

    const candles = [
      { symbol: 'AAPL', open: 180, high: 183, low: 179, close: 182, volume: 4200, timestamp: '2026-12-23T10:00:00.000Z' },
    ];
    jest.spyOn(PriceHistory, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue(candles),
      }),
    });

    const res = await request(app).get('/api/market/history?symbol=aapl');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(candles);
  });

  test('GET /api/news returns filtered news articles with sentiment', async () => {
    const articles = [
      {
        symbol: 'AAPL',
        title: 'Apple beats quarterly revenue expectations',
        sentimentLabel: 'positive',
        sentimentScore: 0.78,
      },
    ];
    jest.spyOn(News, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue(articles),
      }),
    });

    const res = await request(app).get('/api/news?symbol=AAPL');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(articles);
  });

  test('checkPriceAlerts triggers targetHigh & abnormalMovePct, saves watchlist, and emits Socket.io alert', async () => {
    const saveMock = jest.fn().mockResolvedValue(true);
    const mockWatchlist = {
      _id: 'wl-1',
      userId: 'user-1',
      name: 'Tech Alerts',
      symbols: [
        { symbol: 'AAPL', targetHigh: 190, targetLow: null, abnormalMovePct: null, triggeredAt: null, status: 'active' },
        { symbol: 'NVDA', targetHigh: null, targetLow: null, abnormalMovePct: 5, triggeredAt: null, status: 'active' },
      ],
      save: saveMock,
    };

    jest.spyOn(Watchlist, 'find').mockResolvedValue([mockWatchlist]);
    const mockIo = { emit: jest.fn() };

    const triggered = await checkPriceAlerts(
      {
        AAPL: { price: 192.5, prevPrice: 189 },
        NVDA: { price: 110, prevPrice: 100 },
      },
      mockIo
    );

    expect(triggered).toHaveLength(2);
    expect(triggered[0].reason).toBe('targetHigh');
    expect(triggered[1].reason).toBe('abnormalMovePct');
    expect(mockWatchlist.symbols[0].status).toBe('triggered');
    expect(mockWatchlist.symbols[0].triggeredAt).toBeInstanceOf(Date);
    expect(mockWatchlist.symbols[1].status).toBe('triggered');
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(mockIo.emit).toHaveBeenCalledTimes(2);
    expect(mockIo.emit).toHaveBeenCalledWith('alert:triggered', expect.objectContaining({ symbol: 'AAPL' }));
  });
});
