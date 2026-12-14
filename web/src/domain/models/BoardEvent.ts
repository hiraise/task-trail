import type { BoardId } from "../types";

export type BoardEventKind = "changed" | "deleted";

export interface BoardEvent {
  kind: BoardEventKind;
  boardId: BoardId;
}
