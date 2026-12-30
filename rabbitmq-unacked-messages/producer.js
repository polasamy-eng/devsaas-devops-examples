// Publishes 50 persistent messages to the durable queue "orders".
const amqp = require('amqplib');

const URL = process.env.AMQP_URL || 'amqp://guest:guest@localhost:5672';
const QUEUE = process.env.QUEUE || 'orders';
const COUNT = Number(process.env.COUNT || 50);

(async () => {
  const conn = await amqp.connect(URL);
  const ch = await conn.createChannel();
  await ch.assertQueue(QUEUE, { durable: true });
  for (let i = 1; i <= COUNT; i += 1) {
    ch.sendToQueue(QUEUE, Buffer.from(JSON.stringify({ orderId: i })), { persistent: true });
  }
  await ch.waitForConfirms();
  console.log(`published ${COUNT} messages to ${QUEUE}`);
  await ch.close();
  await conn.close();
})().catch((err) => {
  console.error('producer failed:', err.message);
  process.exit(1);
});
