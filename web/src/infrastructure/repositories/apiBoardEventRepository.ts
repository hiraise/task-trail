import type { BoardEvent, BoardEventKind } from "@/domain/models/BoardEvent";
import type { BoardEventRepository } from "@/domain/repositories/BoardEventRepository";

import type { BoardEvent as BoardEventDto } from "../api/generated";
import { API_ROUTES, API_URL } from "../config/apiRoutes";

const toBoardEvent = (kind: BoardEventKind, event: Event): BoardEvent => {
  const data = JSON.parse((event as MessageEvent<string>).data) as BoardEventDto;

  return { kind, boardId: data.boardId };
};

const createBoardEventRepository = (): BoardEventRepository => ({
  subscribe(boardId, handlers) {
    const source = new EventSource(`${API_URL}${API_ROUTES.BOARD_EVENTS(boardId)}`, {
      withCredentials: true,
    });
    const onChanged = (event: Event) => handlers.onEvent(toBoardEvent("changed", event));
    const onDeleted = (event: Event) => handlers.onEvent(toBoardEvent("deleted", event));
    let closed = false;

    source.onopen = handlers.onOpen;
    source.onerror = handlers.onError;
    source.addEventListener("changed", onChanged);
    source.addEventListener("deleted", onDeleted);

    return () => {
      if (closed) return;
      closed = true;
      source.onopen = null;
      source.onerror = null;
      source.removeEventListener("changed", onChanged);
      source.removeEventListener("deleted", onDeleted);
      source.close();
    };
  },
});

export const boardEventRepository: BoardEventRepository = createBoardEventRepository();
