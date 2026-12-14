import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Notification } from "@/domain/models/Notification";
import { notificationRepository } from "@/infrastructure/repositories";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";
import { toastError } from "@/shared/errors/errorMessage";
import { errorTexts } from "@/shared/locales/messages";

import { useCheckAuthStatus } from "../../auth/hooks";

// There is no push channel (ADR-0038): the counter is polled once a minute
const UNREAD_POLL_INTERVAL = 60_000;

/** The unread counter of the bell; polled only while the tab is visible (ADR-0038). */
export function useUnreadNotifications() {
  const { isAuthenticated, authInitializing } = useCheckAuthStatus();

  return useQuery<number, Error>({
    queryKey: QUERY_KEYS.notification.unread,
    queryFn: () => notificationRepository.countUnread(),
    refetchInterval: UNREAD_POLL_INTERVAL,
    refetchIntervalInBackground: false,
    enabled: !!isAuthenticated && !authInitializing,
  });
}

/** The newest 100 notifications; fresh on every visit of the page. */
export function useNotifications() {
  return useQuery<Notification[], Error>({
    queryKey: QUERY_KEYS.notification.list,
    queryFn: () => notificationRepository.findAll(),
    staleTime: 0,
  });
}

interface NotificationCacheSnapshot {
  previousNotifications: Notification[] | undefined;
  previousUnreadCount: number | undefined;
}

export function useSetNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation<Notification, Error, { id: string; read: boolean }, NotificationCacheSnapshot>({
    mutationFn: ({ id, read }) => notificationRepository.setRead(id, read),
    onMutate: async ({ id, read }) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notification.all });
      const previousNotifications = queryClient.getQueryData<Notification[]>(
        QUERY_KEYS.notification.list,
      );
      const previousUnreadCount = queryClient.getQueryData<number>(QUERY_KEYS.notification.unread);
      const target = previousNotifications?.find((notification) => notification.id === id);

      queryClient.setQueryData<Notification[]>(QUERY_KEYS.notification.list, (current) =>
        current?.map((notification) =>
          notification.id === id
            ? { ...notification, readAt: read ? new Date().toISOString() : undefined }
            : notification,
        ),
      );
      if (target && previousUnreadCount !== undefined && !!target.readAt !== read) {
        queryClient.setQueryData<number>(
          QUERY_KEYS.notification.unread,
          read ? Math.max(0, previousUnreadCount - 1) : previousUnreadCount + 1,
        );
      }

      return { previousNotifications, previousUnreadCount };
    },
    onSuccess: (serverNotification) => {
      queryClient.setQueryData<Notification[]>(QUERY_KEYS.notification.list, (current) =>
        current?.map((notification) =>
          notification.id === serverNotification.id ? serverNotification : notification,
        ),
      );
    },
    onError: (error, _variables, context) => {
      if (context) {
        queryClient.setQueryData(QUERY_KEYS.notification.list, context.previousNotifications);
        if (context.previousUnreadCount === undefined) {
          queryClient.removeQueries({ queryKey: QUERY_KEYS.notification.unread, exact: true });
        } else {
          queryClient.setQueryData(QUERY_KEYS.notification.unread, context.previousUnreadCount);
        }
      }
      toastError(error, errorTexts.somethingWentWrong);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notification.all }),
  });
}

export function useReadAllNotifications() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, void, NotificationCacheSnapshot>({
    mutationFn: () => notificationRepository.readAll(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notification.all });
      const previousNotifications = queryClient.getQueryData<Notification[]>(
        QUERY_KEYS.notification.list,
      );
      const previousUnreadCount = queryClient.getQueryData<number>(QUERY_KEYS.notification.unread);
      const readAt = new Date().toISOString();

      queryClient.setQueryData<Notification[]>(QUERY_KEYS.notification.list, (current) =>
        current?.map((notification) =>
          notification.readAt ? notification : { ...notification, readAt },
        ),
      );
      queryClient.setQueryData<number>(QUERY_KEYS.notification.unread, 0);

      return { previousNotifications, previousUnreadCount };
    },
    onError: (error, _variables, context) => {
      if (context) {
        queryClient.setQueryData(QUERY_KEYS.notification.list, context.previousNotifications);
        if (context.previousUnreadCount === undefined) {
          queryClient.removeQueries({ queryKey: QUERY_KEYS.notification.unread, exact: true });
        } else {
          queryClient.setQueryData(QUERY_KEYS.notification.unread, context.previousUnreadCount);
        }
      }
      toastError(error, errorTexts.somethingWentWrong);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notification.all }),
  });
}
