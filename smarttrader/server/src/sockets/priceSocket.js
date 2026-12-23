function initPriceSocket(io, { intervalMs = 5000 } = {}) {
  io.on('connection', (socket) => {
    const timer = setInterval(() => {
      socket.emit('price:update', {
        symbol: 'AAPL',
        price: Number((180 + Math.random() * 5).toFixed(2)),
        timestamp: new Date().toISOString(),
      });
    }, intervalMs);

    socket.on('disconnect', () => {
      clearInterval(timer);
    });
  });

  return io;
}

module.exports = {
  initPriceSocket,
};
