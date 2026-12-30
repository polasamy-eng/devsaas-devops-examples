// Reads the queue and every channel from the management API and prints where the
// unacked messages are. Plain fetch, no SDK.
//
//   node diagnose.js
//   API=http://localhost:15672 QUEUE=orders RABBITMQ_USER=guest RABBITMQ_PASS=guest node diagnose.js
const API = process.env.API || 'http://localhost:15672';
const QUEUE = process.env.QUEUE || 'orders';
const USER = process.env.RABBITMQ_USER || 'guest';
const PASS = process.env.RABBITMQ_PASS || 'guest';

const auth = 'Basic ' + Buffer.from(`${USER}:${PASS}`).toString('base64');

async function get(path) {
  const res = await fetch(`${API}${path}`, { headers: { authorization: auth } });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status} ${res.statusText}`);
  return res.json();
}

(async () => {
  const queue = await get(`/api/queues/%2F/${QUEUE}`);
  const channels = await get('/api/channels');

  console.log(`queue ${QUEUE}`);
  console.log(`  messages              ${queue.messages}`);
  console.log(`  messages_ready        ${queue.messages_ready}`);
  console.log(`  messages_unacknowledged ${queue.messages_unacknowledged}`);
  console.log(`  consumers             ${queue.consumers}`);

  const holding = channels.filter((c) => (c.messages_unacknowledged || 0) > 0);
  if (holding.length === 0) {
    console.log('\nno channel is holding unacked messages');
  } else {
    console.log('\nchannels holding unacked messages');
    for (const c of holding) {
      const conn = c.connection_details || {};
      console.log(`  channel ${c.name}  unacked ${c.messages_unacknowledged}  connection ${conn.name || 'unknown'}`);
    }
  }

  if (queue.consumers === 0 && queue.messages_unacknowledged > 0) {
    console.log('\nverdict: messages are stuck on a channel that no longer has a consumer.');
    console.log('run `node fix.js` to close those connections so the broker requeues the messages.');
  } else if (queue.consumers === 0 && queue.messages_ready > 0) {
    console.log('\nverdict: nothing is consuming this queue, but nothing is stuck either.');
  }
})().catch((err) => {
  console.error('diagnose failed:', err.message);
  process.exit(1);
});
