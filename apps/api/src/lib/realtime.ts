import crypto from "node:crypto";

type RealtimeEvent = {
  id: string;
  tenantId: string;
  topic: string;
  type: string;
  createdAt: string;
  payload?: Record<string, unknown>;
};

type RealtimeSubscriber = {
  id: string;
  topics: Set<string>;
  send: (event: RealtimeEvent) => void;
};

const tenantSubscribers = new Map<string, Map<string, RealtimeSubscriber>>();

function createEventId() {
  // Use cryptographically secure random values instead of Math.random
  return `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
}

export function subscribeToTenantEvents(
  tenantId: string,
  topics: string[],
  send: (event: RealtimeEvent) => void,
) {
  const subscriberId = createEventId();
  const normalizedTopics = new Set(topics.filter(Boolean));
  const tenantMap =
    tenantSubscribers.get(tenantId) ?? new Map<string, RealtimeSubscriber>();

  tenantMap.set(subscriberId, {
    id: subscriberId,
    topics: normalizedTopics,
    send,
  });

  tenantSubscribers.set(tenantId, tenantMap);

  return () => {
    const currentMap = tenantSubscribers.get(tenantId);
    if (!currentMap) {
      return;
    }

    currentMap.delete(subscriberId);

    if (!currentMap.size) {
      tenantSubscribers.delete(tenantId);
    }
  };
}

export function publishTenantEvent(input: {
  tenantId: string;
  topic: string;
  type: string;
  payload?: Record<string, unknown>;
}) {
  const tenantMap = tenantSubscribers.get(input.tenantId);

  if (!tenantMap?.size) {
    return;
  }

  const event: RealtimeEvent = {
    id: createEventId(),
    tenantId: input.tenantId,
    topic: input.topic,
    type: input.type,
    createdAt: new Date().toISOString(),
    payload: input.payload,
  };

  for (const subscriber of tenantMap.values()) {
    if (
      !subscriber.topics.size ||
      subscriber.topics.has(input.topic) ||
      subscriber.topics.has("*")
    ) {
      subscriber.send(event);
    }
  }
}

export function getRealtimeStatus() {
  return {
    tenants: tenantSubscribers.size,
    subscribers: Array.from(tenantSubscribers.values()).reduce(
      (sum, subscribers) => sum + subscribers.size,
      0,
    ),
  };
}
