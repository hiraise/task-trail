import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import type { BoardId } from "@/domain/types";
import { boardEventRepository, boardRepository, userRepository } from "@/infrastructure/repositories";
import { ROUTES } from "@/shared/config/routes";
import { AppError, AppErrorType } from "@/shared/errors/types";

import { forgetBoard, invalidateBoard } from "./boardCache";

const INITIAL_RETRY_DELAY_MS = 3_000;
const MAX_RETRY_DELAY_MS = 30_000;
const INVALIDATION_DELAY_MS = 100;

interface UseBoardEventsOptions {
  enabled: boolean;
}

export function useBoardEvents(boardId: BoardId, { enabled }: UseBoardEventsOptions) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!enabled) return undefined;

    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let invalidationTimer: ReturnType<typeof setTimeout> | undefined;
    let retryAttempt = 0;

    function closeSource() {
      const close = unsubscribe;

      unsubscribe = undefined;
      close?.();
    }

    function clearReconnectTimer() {
      if (reconnectTimer !== undefined) clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }

    function clearInvalidationTimer() {
      if (invalidationTimer !== undefined) clearTimeout(invalidationTimer);
      invalidationTimer = undefined;
    }

    function stop() {
      disposed = true;
      closeSource();
      clearReconnectTimer();
      clearInvalidationTimer();
    }

    function leaveBoard() {
      stop();
      forgetBoard(queryClient, boardId);
      void navigate({ to: ROUTES.boards, replace: true });
    }

    function logout() {
      stop();
      queryClient.clear();
      void navigate({
        to: ROUTES.login,
        replace: true,
        search: { from: location.href },
      });
    }

    function scheduleReconnect() {
      const delay = Math.min(INITIAL_RETRY_DELAY_MS * 2 ** retryAttempt, MAX_RETRY_DELAY_MS);

      retryAttempt += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, delay);
    }

    async function recover() {
      try {
        // Keep repository errors distinct: checkAuthStatusUseCase also turns network failures into logged-out state.
        await userRepository.getCurrentUser();
        if (disposed) return;
        await boardRepository.findById(boardId);
        if (!disposed) connect();
      } catch (error) {
        if (disposed) return;
        if (error instanceof AppError && error.type === AppErrorType.NOT_FOUND) {
          leaveBoard();

          return;
        }
        if (error instanceof AppError && error.type === AppErrorType.UNAUTHORIZED) {
          logout();

          return;
        }
        scheduleReconnect();
      }
    }

    function connect() {
      if (disposed) return;

      unsubscribe = boardEventRepository.subscribe(boardId, {
        onOpen: () => {
          if (disposed) return;
          retryAttempt = 0;
          clearInvalidationTimer();
          invalidateBoard(queryClient, boardId);
        },
        onEvent: (event) => {
          if (disposed || event.boardId !== boardId) return;
          if (event.kind === "deleted") {
            leaveBoard();

            return;
          }
          if (invalidationTimer !== undefined) return;
          invalidationTimer = setTimeout(() => {
            invalidationTimer = undefined;
            invalidateBoard(queryClient, boardId);
          }, INVALIDATION_DELAY_MS);
        },
        onError: () => {
          closeSource();
          if (!disposed) void recover();
        },
      });
    }

    connect();

    return stop;
  }, [boardId, enabled, location.href, navigate, queryClient]);
}
