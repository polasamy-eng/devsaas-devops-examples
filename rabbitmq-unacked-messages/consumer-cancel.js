// The failure in the article, reproduced deterministically.
//
// The consumer takes messages with manual ack and prefetch 1, then cancels its
// own consumer tag while the channel and connection stay open. The queue now has
// consumers = 0 and messages_unacknowledged > 0, and nothing moves until that
// channel or connection goes away.
const amqp = require('amqplib');

const URL = process.env.AMQP_URL || 'amqp://guest:guest@localhost:5672';
const QUEUE = process.env.QUEUE || 'orders';
const TAKE = Number(process.env.TAKE || 10);

(async () => {
  const conn = await amqp.connect(URL);
  const ch = await conn.createChannel();
  await ch.prefetch(1);
  await ch.assertQueue(QUEUE, { durable: true });

  let received = 0;
  const { consumerTag } = await ch.consume(QUEUE, (msg) => {
    if (!msg) return;
    received += 1;
    console.log(`received ${msg.content.toString()}, not acking`);
    if (received >= TAKE) {
      ch.cancel(consumerTag).then(() => {
        console.log(`cancelled the consumer after ${received} unacked deliveries`);
        console.log('process stays alive on purpose; press Ctrl+C to exit');
      });
    }
    // no ack on purpose
  });

  process.on('SIGINT', async () => {
    await ch.close();
    await conn.close();
    process.exit(0);
  });
})().catch((err) => {
  console.error('consumer failed:', err.message);
  process.exit(1);
});
