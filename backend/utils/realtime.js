// Lightweight Server-Sent Events (SSE) hub for instant real-time in-app alerts.
// Zero extra npm packages required — pairs with Firebase FCM push notifications.

const clientsByUser = new Map();

function addClient(userId, res) {
  const key = String(userId || "");
  if (!key) return;
  let set = clientsByUser.get(key);
  if (!set) {
    set = new Set();
    clientsByUser.set(key, set);
  }
  set.add(res);
}

function removeClient(userId, res) {
  const key = String(userId || "");
  const set = clientsByUser.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) {
    clientsByUser.delete(key);
  }
}

function emitToUser(userId, eventName, data) {
  const key = String(userId || "");
  const set = clientsByUser.get(key);
  if (!set || set.size === 0) return 0;

  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  let delivered = 0;
  for (const res of set) {
    try {
      res.write(payload);
      delivered += 1;
    } catch {
      set.delete(res);
    }
  }
  return delivered;
}

module.exports = {
  addClient,
  removeClient,
  emitToUser,
};
