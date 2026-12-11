import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Board } from "@/domain/models/Board";
import type { BoardEventHandlers } from "@/domain/repositories/BoardEventRepository";
import type { CurrentUser } from "@/domain/models/User";
import { boardEventRepository, boardRepository, userRepository } from "@/infrastructure/repositories";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";
import { AppError, AppErrorType } from "@/shared/errors/types";

import { useBoardEvents } from "./useBoardEvents";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNavigate: () => navigate,
  useLocation: () => ({ href: "/boards/board-1" }),
}));

vi.mock("@/infrastructure/repositories", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  boardEventRepository: { subscribe: vi.fn() },
  boardRepository: { findById: vi.fn() },
  userRepository: { getCurrentUser: vi.fn() },
}));

interface Subscription {
  handlers: BoardEventHandlers;
  close: ReturnType<typeof vi.fn>;
}

const boardId = "board-1";
const subscriptions: Subscription[] = [];
const currentUser = {} as CurrentUser;
const board = { id: boardId } as Board;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

function setup(enabled = true) {
  const queryClient = new QueryClient();

  queryClient.setQueryData(QUERY_KEYS.board.detail(boardId), board);
  queryClient.setQueryData(QUERY_KEYS.board.tasks(boardId), []);
  queryClient.setQueryData(QUERY_KEYS.board.all, [board]);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  const view = renderHook(({ active }) => useBoardEvents(boardId, { enabled: active }), {
    wrapper,
    initialProps: { active: enabled },
  });

  return { queryClient, ...view };
}

function expectBoardInvalidated(queryClient: QueryClient) {
  expect(queryClient.getQueryState(QUERY_KEYS.board.detail(boardId))?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(QUERY_KEYS.board.tasks(boardId))?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(QUERY_KEYS.board.all)?.isInvalidated).toBe(true);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  subscriptions.length = 0;
  vi.mocked(boardEventRepository.subscribe).mockImplementation((_id, handlers) => {
    const subscription = { handlers, close: vi.fn() };

    subscriptions.push(subscription);

    return subscription.close;
  });
  vi.mocked(userRepository.getCurrentUser).mockResolvedValue(currentUser);
  vi.mocked(boardRepository.findById).mockResolvedValue(board);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useBoardEvents", () => {
  it("invalidates detail, tasks and list as soon as the stream opens", () => {
    const { queryClient } = setup();

    act(() => subscriptions[0].handlers.onOpen());

    expectBoardInvalidated(queryClient);
  });

  it("coalesces changed bursts into one cache invalidation", async () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    act(() => subscriptions[0].handlers.onEvent({ kind: "changed", boardId }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    act(() => subscriptions[0].handlers.onEvent({ kind: "changed", boardId }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(49);
    });
    expect(invalidate).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    expect(invalidate).toHaveBeenCalledTimes(3);
    expectBoardInvalidated(queryClient);
  });

  it("forgets a deleted board, cancels pending work and navigates away", async () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    act(() => {
      subscriptions[0].handlers.onEvent({ kind: "changed", boardId });
      subscriptions[0].handlers.onEvent({ kind: "deleted", boardId });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(subscriptions[0].close).toHaveBeenCalledOnce();
    expect(queryClient.getQueryState(QUERY_KEYS.board.detail(boardId))).toBeUndefined();
    expect(queryClient.getQueryState(QUERY_KEYS.board.tasks(boardId))).toBeUndefined();
    expect(queryClient.getQueryState(QUERY_KEYS.board.all)?.isInvalidated).toBe(true);
    expect(invalidate).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith({ to: "/boards", replace: true });
  });

  it("refreshes the session and checks access before an immediate reconnect", async () => {
    const order: string[] = [];

    vi.mocked(userRepository.getCurrentUser).mockImplementation(async () => {
      order.push("user");

      return currentUser;
    });
    vi.mocked(boardRepository.findById).mockImplementation(async () => {
      order.push("board");

      return board;
    });
    setup();

    await act(async () => {
      subscriptions[0].handlers.onError();
    });

    expect(order).toEqual(["user", "board"]);
    expect(subscriptions[0].close).toHaveBeenCalledOnce();
    expect(subscriptions).toHaveLength(2);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("backs off offline recovery without clearing the session", async () => {
    vi.mocked(userRepository.getCurrentUser).mockRejectedValue(
      new AppError(AppErrorType.NETWORK, "offline"),
    );
    const { queryClient } = setup();

    await act(async () => {
      subscriptions[0].handlers.onError();
    });
    expect(subscriptions).toHaveLength(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(QUERY_KEYS.board.detail(boardId))).toEqual(board);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_999);
    });
    expect(subscriptions).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(subscriptions).toHaveLength(2);

    await act(async () => {
      subscriptions[1].handlers.onError();
      await vi.advanceTimersByTimeAsync(5_999);
    });
    expect(subscriptions).toHaveLength(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(subscriptions).toHaveLength(3);
  });

  it("forgets the board and stops recovery when membership is lost", async () => {
    vi.mocked(boardRepository.findById).mockRejectedValue(
      new AppError(AppErrorType.NOT_FOUND, "not a member"),
    );
    const { queryClient } = setup();

    await act(async () => {
      subscriptions[0].handlers.onError();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(subscriptions).toHaveLength(1);
    expect(queryClient.getQueryState(QUERY_KEYS.board.detail(boardId))).toBeUndefined();
    expect(queryClient.getQueryState(QUERY_KEYS.board.tasks(boardId))).toBeUndefined();
    expect(navigate).toHaveBeenCalledWith({ to: "/boards", replace: true });
  });

  it("clears cached user data and returns to login on an unrecoverable session", async () => {
    vi.mocked(userRepository.getCurrentUser).mockRejectedValue(
      new AppError(AppErrorType.UNAUTHORIZED, "session expired"),
    );
    const { queryClient } = setup();

    await act(async () => {
      subscriptions[0].handlers.onError();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(subscriptions).toHaveLength(1);
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(navigate).toHaveBeenCalledWith({
      to: "/auth",
      replace: true,
      search: { from: "/boards/board-1" },
    });
  });

  it("does not let late recovery act after cleanup", async () => {
    const request = deferred<CurrentUser>();

    vi.mocked(userRepository.getCurrentUser).mockReturnValue(request.promise);
    const { unmount } = setup();

    act(() => subscriptions[0].handlers.onError());
    unmount();
    await act(async () => {
      request.resolve(currentUser);
      await request.promise;
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(boardRepository.findById).not.toHaveBeenCalled();
    expect(subscriptions).toHaveLength(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("subscribes only while enabled across hook-order-safe transitions", () => {
    const { rerender } = setup(false);

    expect(subscriptions).toHaveLength(0);

    rerender({ active: true });
    expect(subscriptions).toHaveLength(1);
    rerender({ active: false });
    expect(subscriptions[0].close).toHaveBeenCalledOnce();
    rerender({ active: true });
    expect(subscriptions).toHaveLength(2);
  });
});
