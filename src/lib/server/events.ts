type ServerEventType =
  | "sim.updated"
  | "policy.approved"
  | "diversion.approved"
  | "pos.evaluated"
  | "report.submitted"
  | "demo.reset";

interface ServerEvent {
  id: number;
  type: ServerEventType;
  at: string;
  data: unknown;
}

type Listener = (event: ServerEvent) => void;

interface Hub {
  nextId: number;
  listeners: Set<Listener>;
}

const HUB_KEY = Symbol.for("sitanggap.events.hub");

/** One hub per server process, kept on `globalThis` so dev hot reloads reuse open streams. */
function hub(): Hub {
  const scope = globalThis as typeof globalThis & { [HUB_KEY]?: Hub };
  scope[HUB_KEY] ??= { nextId: 1, listeners: new Set() };
  return scope[HUB_KEY];
}

export function subscribe(listener: Listener): () => void {
  const { listeners } = hub();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publish(type: ServerEventType, data: unknown): ServerEvent {
  const state = hub();
  const event: ServerEvent = { id: state.nextId++, type, at: new Date().toISOString(), data };
  for (const listener of [...state.listeners]) {
    try {
      listener(event);
    } catch {
      state.listeners.delete(listener);
    }
  }
  return event;
}

export function formatSse(event: ServerEvent): string {
  return `id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;
}
