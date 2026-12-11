import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Notification } from "@/domain/models/Notification";
import { notificationRepository } from "@/infrastructure/repositories";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { useReadAllNotifications, useSetNotificationRead } from "./useNotifications";

vi.mock("@/infrastructure/repositories", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  notificationRepository: {
    findAll: vi.fn(),
    countUnread: vi.fn(),
    setRead: vi.fn(),
    readAll: vi.fn(),
  },
}));

const unreadNotification: Notification = {
  id: "n1",
  kind: "assigned",
  task: { id: "t1", key: "DS-12", name: "Макет" },
  actor: { id: "u1", email: "anna@example.com", username: "Анна" },
  createdAt: "2026-10-28T09:00:00Z",
};
const readNotification: Notification = {
  ...unreadNotification,
  id: "n2",
  readAt: "2026-10-28T10:00:00Z",
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function setup(initialNotifications: Notification[], initialUnreadCount: number | undefined) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  queryClient.setQueryData(QUERY_KEYS.notification.list, initialNotifications);
  if (initialUnreadCount !== undefined) {
    queryClient.setQueryData(QUERY_KEYS.notification.unread, initialUnreadCount);
  }
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  return { queryClient, wrapper };
}

describe("useSetNotificationRead", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates the target row and count before the response, then adopts the server notification", async () => {
    const request = deferred<Notification>();

    vi.mocked(notificationRepository.setRead).mockReturnValue(request.promise);
    const { queryClient, wrapper } = setup([unreadNotification, readNotification], 2);
    const { result } = renderHook(() => useSetNotificationRead(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "n1", read: true });
    });

    expect(notificationRepository.setRead).toHaveBeenCalledWith("n1", true);
    const optimistic = queryClient.getQueryData<Notification[]>(QUERY_KEYS.notification.list);

    expect(optimistic?.[0].readAt).toEqual(expect.any(String));
    expect(optimistic?.[1]).toBe(readNotification);
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(1);

    const serverNotification = { ...unreadNotification, readAt: "2026-12-11T06:00:00Z" };

    await act(async () => {
      request.resolve(serverNotification);
      await request.promise;
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(queryClient.getQueryData(QUERY_KEYS.notification.list)).toEqual([
      serverNotification,
      readNotification,
    ]);
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(1);
  });

  it("marks a read row unread and increments the count", async () => {
    const request = deferred<Notification>();

    vi.mocked(notificationRepository.setRead).mockReturnValue(request.promise);
    const { queryClient, wrapper } = setup([readNotification], 0);
    const { result } = renderHook(() => useSetNotificationRead(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "n2", read: false });
    });

    expect(queryClient.getQueryData<Notification[]>(QUERY_KEYS.notification.list)?.[0].readAt).toBe(
      undefined,
    );
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(1);

    await act(async () => {
      request.resolve(unreadNotification);
      await request.promise;
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("does not adjust the count when the row is already in the requested state", async () => {
    const request = deferred<Notification>();

    vi.mocked(notificationRepository.setRead).mockReturnValue(request.promise);
    const { queryClient, wrapper } = setup([readNotification], 3);
    const { result } = renderHook(() => useSetNotificationRead(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "n2", read: true });
    });

    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(3);

    await act(async () => {
      request.resolve(readNotification);
      await request.promise;
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("restores the exact list and count snapshots on rejection", async () => {
    const request = deferred<Notification>();

    vi.mocked(notificationRepository.setRead).mockReturnValue(request.promise);
    const initialNotifications = [{ ...unreadNotification }, { ...readNotification }];
    const { queryClient, wrapper } = setup(initialNotifications, 7);
    const { result } = renderHook(() => useSetNotificationRead(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: "n1", read: true });
    });
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(6);

    const rejected = request.promise.catch(() => undefined);

    await act(async () => {
      request.reject(new Error("request failed"));
      await rejected;
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(queryClient.getQueryData(QUERY_KEYS.notification.list)).toStrictEqual(initialNotifications);
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(7);
  });
});

describe("useReadAllNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks every listed unread row and zeroes the count before the response", async () => {
    const request = deferred<void>();

    vi.mocked(notificationRepository.readAll).mockReturnValue(request.promise);
    const { queryClient, wrapper } = setup([unreadNotification, readNotification], 101);
    const { result } = renderHook(() => useReadAllNotifications(), { wrapper });

    await act(async () => {
      result.current.mutate();
    });

    expect(notificationRepository.readAll).toHaveBeenCalledOnce();
    const optimistic = queryClient.getQueryData<Notification[]>(QUERY_KEYS.notification.list);

    expect(optimistic?.[0].readAt).toEqual(expect.any(String));
    expect(optimistic?.[1]).toBe(readNotification);
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(0);

    await act(async () => {
      request.resolve(undefined);
      await request.promise;
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(queryClient.getQueryData<Notification[]>(QUERY_KEYS.notification.list)).toEqual(
      optimistic,
    );
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(0);
  });

  it.each([101, undefined])("restores exact snapshots when the count is %s", async (count) => {
    const request = deferred<void>();

    vi.mocked(notificationRepository.readAll).mockReturnValue(request.promise);
    const initialNotifications = [{ ...unreadNotification }, { ...readNotification }];
    const { queryClient, wrapper } = setup(initialNotifications, count);
    const { result } = renderHook(() => useReadAllNotifications(), { wrapper });

    await act(async () => {
      result.current.mutate();
    });
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(0);

    const rejected = request.promise.catch(() => undefined);

    await act(async () => {
      request.reject(new Error("request failed"));
      await rejected;
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(queryClient.getQueryData(QUERY_KEYS.notification.list)).toStrictEqual(initialNotifications);
    expect(queryClient.getQueryData(QUERY_KEYS.notification.unread)).toBe(count);
  });
});
