const CHANNEL_RETENTION_MS = 5 * 60 * 1000;
const HEARTBEAT_MS = 15 * 1000;

const channels = new Map();

function getOrCreateChannel(jobId) {
  const key = String(jobId);
  let channel = channels.get(key);
  if (!channel) {
    channel = {
      events: [],
      clients: new Set(),
      closed: false,
      cleanupTimer: null,
    };
    channels.set(key, channel);
  }
  return channel;
}

function formatSseFrame(id, event, data) {
  return `id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function scheduleCleanup(jobId, channel) {
  if (channel.cleanupTimer) {
    clearTimeout(channel.cleanupTimer);
  }
  channel.cleanupTimer = setTimeout(() => {
    channels.delete(String(jobId));
  }, CHANNEL_RETENTION_MS);
  if (typeof channel.cleanupTimer.unref === 'function') {
    channel.cleanupTimer.unref();
  }
}

export function hasChannel(jobId) {
  return channels.has(String(jobId));
}

export function createEmitter(jobId) {
  const key = String(jobId);
  const channel = getOrCreateChannel(key);

  if (channel.cleanupTimer) {
    clearTimeout(channel.cleanupTimer);
    channel.cleanupTimer = null;
  }
  channel.events = [];
  channel.closed = false;

  return function emit(event, data) {
    const id = channel.events.length + 1;
    const frame = formatSseFrame(id, event, data);
    channel.events.push({ id, event, data, frame });

    const isTerminal = event === 'complete' || event === 'error';
    if (isTerminal) {
      channel.closed = true;
    }

    for (const res of channel.clients) {
      if (!res.writableEnded) {
        res.write(frame);
        if (isTerminal) {
          res.end();
        }
      }
    }

    if (isTerminal) {
      channel.clients.clear();
      scheduleCleanup(key, channel);
    }
  };
}

export function subscribeSse(jobId, req, res) {
  const key = String(jobId);
  const channel = getOrCreateChannel(key);

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  // Replay buffered events so late-joining clients never miss steps
  for (const entry of channel.events) {
    if (!res.writableEnded) {
      res.write(entry.frame);
    }
  }

  if (channel.closed) {
    if (!res.writableEnded) {
      res.end();
    }
    return;
  }

  channel.clients.add(res);

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keep-alive\n\n');
    }
  }, HEARTBEAT_MS);

  const cleanup = () => {
    clearInterval(heartbeat);
    channel.clients.delete(res);
  };

  req.on('close', cleanup);
  res.on('close', cleanup);
  res.on('error', cleanup);
}

export function resetChannel(jobId) {
  const key = String(jobId);
  const channel = channels.get(key);
  if (channel?.cleanupTimer) {
    clearTimeout(channel.cleanupTimer);
  }
  channels.delete(key);
}
