// Minimal Supabase Realtime (Phoenix v1 JSON) client for one public broadcast
// channel with presence, on Node's built-in WebSocket (Node 22+).
const HEARTBEAT_MS = 25_000;
const JOIN_TIMEOUT_MS = 15_000;
const MAX_BACKOFF_MS = 60_000;

export function connectChannel({ ref, key, topic, presenceKey, onBroadcast, log }) {
  const url = `wss://${ref}.supabase.co/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`;
  const fullTopic = `realtime:${topic}`;
  let socket = null;
  let heartbeat = null;
  let joinTimer = null;
  let pendingHeartbeat = null;
  let joinRef = null;
  let joined = false;
  let ref_ = 0;
  let attempt = 0;
  let closed = false;
  const nextRef = () => String(++ref_);

  const send = (event, payload, extra = {}) => {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(
      JSON.stringify({ topic: fullTopic, event, payload, ref: nextRef(), join_ref: joinRef, ...extra }),
    );
    return true;
  };

  const connect = () => {
    if (closed) return;
    socket = new WebSocket(url);
    socket.addEventListener("open", () => {
      joinRef = nextRef();
      socket.send(
        JSON.stringify({
          topic: fullTopic,
          event: "phx_join",
          payload: {
            config: {
              broadcast: { ack: false, self: false },
              presence: { key: presenceKey, enabled: true },
              postgres_changes: [],
              private: false,
            },
          },
          ref: joinRef,
          join_ref: joinRef,
        }),
      );
      // A join or heartbeat left unanswered closes the socket, which reconnects.
      joinTimer = setTimeout(() => joined || socket?.close(), JOIN_TIMEOUT_MS);
      pendingHeartbeat = null;
      heartbeat = setInterval(() => {
        if (pendingHeartbeat) return socket?.close();
        pendingHeartbeat = nextRef();
        socket?.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: pendingHeartbeat }));
      }, HEARTBEAT_MS);
    });
    socket.addEventListener("message", ({ data }) => {
      let message;
      try {
        message = JSON.parse(String(data));
      } catch {
        return;
      }
      if (message.topic === "phoenix" && message.ref === pendingHeartbeat) pendingHeartbeat = null;
      if (message.topic !== fullTopic) return;
      if (message.event === "phx_reply" && message.ref === joinRef) {
        joined = message.payload?.status === "ok";
        if (!joined) {
          log(`Kanał odrzucił połączenie: ${JSON.stringify(message.payload?.response ?? {})}`);
          socket.close();
          return;
        }
        attempt = 0;
        log("Połączono z kanałem.");
        send("presence", { type: "presence", event: "track", payload: { role: presenceKey } });
        return;
      }
      if (message.event === "broadcast" && message.payload) {
        onBroadcast(message.payload.event, message.payload.payload);
      }
      if (message.event === "phx_error" || message.event === "phx_close") socket?.close();
    });
    socket.addEventListener("close", () => {
      clearInterval(heartbeat);
      clearTimeout(joinTimer);
      joined = false;
      if (closed) return;
      const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt++);
      log(`Połączenie przerwane, ponawiam za ${Math.round(delay / 1000)} s.`);
      setTimeout(connect, delay);
    });
    socket.addEventListener("error", () => {});
  };

  connect();
  return {
    broadcast: (event, payload) =>
      joined && send("broadcast", { type: "broadcast", event, payload }),
    close: () => {
      closed = true;
      clearInterval(heartbeat);
      clearTimeout(joinTimer);
      socket?.close();
    },
  };
}
