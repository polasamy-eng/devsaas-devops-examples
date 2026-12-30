// Closes the connections that are holding unacked messages, so the broker
// requeues them, then prints the queue again to prove it worked.
//
//   node fix.js
//   API=http://localhost:15672 QUEUE=orders node fix.js
const API = process.env.API || 'http://localhost:15672';
const QUEUE = process.env.QUEUE || 'orders';
const USER = process.env.RABBITMQ_USER || 'guest';
const PASS = process.env.RABBITMQ_PASS || 'guest';

const auth = 'Basic ' + Buffer.from(`${USER}:${PASS}`).toString('base64');

async function call(path, method = 'GET') {
  const res = await fetch(`${API}${path}`, { method, headers: { authorization: auth } });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${res.statusText}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

(async () => {
  const before = await call(`/api/queues/%2F/${QUEUE}`);
  const channels = await call('/api/channels');
  const names = new Set();

  for (const c of channels) {
    if ((c.messages_unacknowledged || 0) > 0 && c.connection_details && c.connection_details.name) {
      names.add(c.connection_details.name);
    }
  }

  if (names.size === 0) {
    console.log('no connection is holding unacked messages, nothing to close');
    return;
  }

  for (const name of names) {
    // the connection name is the URL-encoded "peer -> broker" string
    await call(`/api/connections/${encodeURIComponent(name)}`, 'DELETE');
    console.log(`closed connection ${name}`);
  }

  await new Promise((r) => setTimeout(r, 1000));
  const after = await call(`/api/queues/%2F/${QUEUE}`);

  console.log('\nqueue before');
  console.log(`  ready ${before.messages_ready}  unacked ${before.messages_unacknowledged}  consumers ${before.consumers}`);
  console.log('queue after');
  console.log(`  ready ${after.messages_ready}  unacked ${after.messages_unacknowledged}  consumers ${after.consumers}`);
})().catch((err) => {
  console.error('fix failed:', err.message);
  process.exit(1);
});
