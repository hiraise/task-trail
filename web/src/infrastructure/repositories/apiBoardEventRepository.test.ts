import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_ROUTES, API_URL } from "../config/apiRoutes";

import { boardEventRepository } from "./apiBoardEventRepository";

class MockEventSource {
  static instances: MockEventSource[] = [];

  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = vi.fn();
  private listeners = new Map<string, Set<EventListener>>();

  readonly url: string;
  readonly options?: EventSourceInit;

  constructor(url: string, options?: EventSourceInit) {
    this.url = url;
    this.options = options;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: EventListener) {
    const listeners = this.listeners.get(type) ?? new Set<EventListener>();

    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: EventListener) {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string, event: Event) {
    this.listeners.get(type)?.forEach((listener) => listener(event));
  }

  listenerCount(type: string) {
    return this.listeners.get(type)?.size ?? 0;
  }
}

const handlers = () => ({ onOpen: vi.fn(), onEvent: vi.fn(), onError: vi.fn() });

beforeEach(() => {
  MockEventSource.instances = [];
  vi.stubGlobal("EventSource", MockEventSource);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiBoardEventRepository", () => {
  it("uses the credentialed events URL without query credentials", () => {
    const callbacks = handlers();

    boardEventRepository.subscribe("board-1", callbacks);

    const source = MockEventSource.instances[0];

    expect(source.url).toBe(`${API_URL}${API_ROUTES.BOARD_EVENTS("board-1")}`);
    expect(source.url).toBe("http://localhost:8080/v1/boards/board-1/events");
    expect(source.options).toEqual({ withCredentials: true });
    expect(source.url).not.toContain("token");
  });

  it("maps named changed and deleted messages and reports open/error", () => {
    const callbacks = handlers();

    boardEventRepository.subscribe("board-1", callbacks);
    const source = MockEventSource.instances[0];

    source.onopen?.(new Event("open"));
    source.onerror?.(new Event("error"));
    source.emit(
      "changed",
      new MessageEvent("changed", { data: JSON.stringify({ boardId: "board-1" }) }),
    );
    source.emit(
      "deleted",
      new MessageEvent("deleted", { data: JSON.stringify({ boardId: "board-1" }) }),
    );

    expect(callbacks.onOpen).toHaveBeenCalledOnce();
    expect(callbacks.onError).toHaveBeenCalledOnce();
    expect(callbacks.onEvent.mock.calls).toEqual([
      [{ kind: "changed", boardId: "board-1" }],
      [{ kind: "deleted", boardId: "board-1" }],
    ]);
  });

  it("removes every listener and closes only once", () => {
    const callbacks = handlers();
    const unsubscribe = boardEventRepository.subscribe("board-1", callbacks);
    const source = MockEventSource.instances[0];

    unsubscribe();
    unsubscribe();
    source.onopen?.(new Event("open"));
    source.emit(
      "changed",
      new MessageEvent("changed", { data: JSON.stringify({ boardId: "board-1" }) }),
    );

    expect(source.close).toHaveBeenCalledOnce();
    expect(source.onopen).toBeNull();
    expect(source.onerror).toBeNull();
    expect(source.listenerCount("changed")).toBe(0);
    expect(source.listenerCount("deleted")).toBe(0);
    expect(callbacks.onOpen).not.toHaveBeenCalled();
    expect(callbacks.onEvent).not.toHaveBeenCalled();
  });
});
