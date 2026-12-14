import type { QueryClient } from "@tanstack/react-query";

import type { BoardId } from "@/domain/types";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

export function invalidateBoard(queryClient: QueryClient, boardId: BoardId) {
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.board.detail(boardId) });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.board.tasks(boardId) });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.board.all });
}

export function forgetBoard(queryClient: QueryClient, boardId: BoardId) {
  queryClient.removeQueries({ queryKey: QUERY_KEYS.board.detail(boardId) });
  queryClient.removeQueries({ queryKey: QUERY_KEYS.board.tasks(boardId) });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.board.all });
}
