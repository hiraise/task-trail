import type { BoardEvent } from "../models/BoardEvent";
import type { BoardId } from "../types";

export interface BoardEventHandlers {
  onOpen: () => void;
  onEvent: (event: BoardEvent) => void;
  onError: () => void;
}

export interface BoardEventRepository {
  subscribe(boardId: BoardId, handlers: BoardEventHandlers): () => void;
}
