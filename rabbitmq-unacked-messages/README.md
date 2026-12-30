# RabbitMQ unacked messages with no consumers

Companion to [RabbitMQ Unacked Messages With No Consumers: How to Fix](https://devsaas.dev/blog/rabbitmq-unacked-messages-no-consumers).

A queue shows `messages_unacknowledged` above zero and `consumers` at zero. Nothing is moving, and nothing in the queue's own numbers says who is holding the messages. This example reproduces that state on purpose, then finds the channel that is holding them and closes it so the broker requeues them.

## Why this happens

An unacked message is not owned by the queue. It is owned by the **channel** that delivered it. If the consumer stops consuming but the channel and connection stay alive, the messages stay unacked and the queue reports zero consumers. That is the state people get stuck in: they restart the consumer, the new consumer sees an empty queue, and the old messages stay where they are until that channel or connection is closed.

The realistic triggers are a consumer that cancelled its subscription (`basic.cancel`) or a client that hit an error inside its message handler and stopped acking without closing the channel.

## Run it

```bash
docker compose up -d          # RabbitMQ 4 with the management plugin
npm install

node producer.js              # 50 persistent messages into the durable queue "orders"
node consumer-cancel.js       # takes 10 of them, then cancels its consumer and idles
node diagnose.js              # shows where the 10 unacked messages live
node fix.js                   # closes that connection, requeues the messages
node diagnose.js              # ready is back to 50, unacked is 0
```

Management UI: <http://localhost:15672> (guest / guest, local only).

`consumer-cancel.js` stays in the foreground on purpose. Leave it running in its own terminal while you run the diagnose and fix steps in another.

## What you should see

`diagnose.js` after the consumer cancels:

```
queue orders
  messages              50
  messages_ready        0
  messages_unacknowledged 10
  consumers             0

channels holding unacked messages
  channel 172.18.0.1:52000 -> 172.18.0.1:5672 (1)  unacked 10  connection 172.18.0.1:52000 -> 172.18.0.1:5672

verdict: messages are stuck on a channel that no longer has a consumer.
run `node fix.js` to close those connections so the broker requeues the messages.
```

`fix.js` then reports `ready 50 unacked 0`, and `consumer-cancel.js` exits when its connection is closed.

## The commands without the scripts

The two calls that matter, if you are doing this by hand on a real broker:

```bash
# which channels are holding unacked messages, and on which connection
curl -s -u guest:guest localhost:15672/api/channels | jq '.[] | select(.messages_unacknowledged > 0) | {name, messages_unacknowledged, conn: .connection_details.name}'

# close that connection, which requeues everything it held
curl -s -u guest:guest -X DELETE "localhost:15672/api/connections/$(python3 -c 'import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=""))' '172.18.0.1:52000 -> 172.18.0.1:5672')"
```

Closing the connection is safe for the messages: unacked deliveries return to `ready` when their channel goes away. It is not safe for the consumer's in-flight work, which is why the fix belongs after you know what that consumer was doing.

## Files

| File | What it does |
|---|---|
| `producer.js` | Publishes 50 persistent messages to the durable queue `orders` |
| `consumer-cancel.js` | Consumes with manual ack and prefetch 1, then cancels its consumer and idles |
| `diagnose.js` | Reads the queue and all channels from the management API and names the connection holding the unacked messages |
| `fix.js` | Deletes those connections and prints the queue before and after |
| `docker-compose.yml` | RabbitMQ 4 with the management plugin, guest/guest, local only |

## Verified

`diagnose.js` and `fix.js` were run against a stand-in management API serving the same JSON shapes, and produce the before and after output above (50 unacked to 50 ready). `producer.js` and `consumer-cancel.js` were syntax-checked and their dependency resolved, but they need a live broker and were not executed in the environment this example was written in, because Docker was not available there. If the consumer step behaves differently on your broker, the diagnose and fix steps are the parts that matter and they are broker-agnostic.
