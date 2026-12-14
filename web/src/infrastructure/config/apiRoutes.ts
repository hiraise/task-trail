import type { BoardId, CommentId, LabelId, ProjectId, TaskId, UserId } from "@/domain/types";

/** API address (`VITE_API_URL`, web/README.md); on the local stack — the relative `/api`. */
export const API_URL: string = import.meta.env.VITE_API_URL || "http://localhost:8080";

const API_VERSION = "/v1";
const AUTH = `${API_VERSION}/auth`;
const PASSWORD = `${AUTH}/password`;
const USERS = `${API_VERSION}/users`;
const USERS_ME = `${USERS}/me`;
const PROJECTS = `${API_VERSION}/projects`;
const TASKS = `${API_VERSION}/tasks`;
const BOARDS = `${API_VERSION}/boards`;
const FILES = `${API_VERSION}/files`;
const NOTIFICATIONS = `${API_VERSION}/notifications`;
const INVITATIONS = `${AUTH}/invitations`;
const ADMIN = `${API_VERSION}/admin`;
const ADMIN_SETTINGS = `${ADMIN}/settings`;
const ADMIN_MAIL = `${ADMIN_SETTINGS}/mail`;
const ADMIN_USERS = `${ADMIN}/users`;

export const API_ROUTES = {
  // AUTH API
  LOGIN: `${AUTH}/login`,
  LOGOUT: `${AUTH}/logout`,
  SIGNUP: `${AUTH}/register`,
  REFRESH: `${AUTH}/refresh`,
  CHANGE_PASSWORD: `${PASSWORD}/change`,
  FORGOT_PASSWORD: `${PASSWORD}/forgot`,
  RESET_PASSWORD: `${PASSWORD}/reset`,
  INVITATION_LOOKUP: `${INVITATIONS}/lookup`,
  INVITATION_ACCEPT: `${INVITATIONS}/accept`,
  PUBLIC_SETTINGS: `${API_VERSION}/settings/public`,
  // PROJECTS API
  PROJECTS: PROJECTS,
  PROJECT_BY_ID: (id: ProjectId) => `${PROJECTS}/${id}`,
  PROJECT_MEMBERS: (id: ProjectId) => `${PROJECTS}/${id}/members`,
  PROJECT_MEMBER: (projectId: ProjectId, userId: UserId) =>
    `${PROJECTS}/${projectId}/members/${userId}`,
  GET_CANDIDATES: `${PROJECTS}/candidates`,
  LEAVE_PROJECT: (id: ProjectId) => `${PROJECTS}/${id}/leave`,
  PROJECT_TASKS: (id: ProjectId) => `${PROJECTS}/${id}/tasks`,
  PROJECT_ARCHIVED: (id: ProjectId) => `${PROJECTS}/${id}/archived`,
  PROJECT_LABELS: (id: ProjectId) => `${PROJECTS}/${id}/labels`,
  PROJECT_LABEL: (projectId: ProjectId, labelId: LabelId) => `${PROJECTS}/${projectId}/labels/${labelId}`,
  // TASKS API: each task operation has its own URL (ADR-0002)
  TASKS: TASKS,
  TASK_BY_ID: (id: TaskId) => `${TASKS}/${id}`,
  TASK_STATUS: (id: TaskId) => `${TASKS}/${id}/status`,
  TASK_PRIORITY: (id: TaskId) => `${TASKS}/${id}/priority`,
  TASK_DUE_DATE: (id: TaskId) => `${TASKS}/${id}/due-date`,
  TASK_ASSIGNEE: (id: TaskId) => `${TASKS}/${id}/assignee`,
  TASK_LABELS: (id: TaskId) => `${TASKS}/${id}/labels`,
  TASK_PROJECT: (id: TaskId) => `${TASKS}/${id}/project`,
  TASK_ARCHIVED: (id: TaskId) => `${TASKS}/${id}/archived`,
  TASK_SUBTASKS: (id: TaskId) => `${TASKS}/${id}/subtasks`,
  TASK_PARENT: (id: TaskId) => `${TASKS}/${id}/parent`,
  TASK_COMMENTS: (id: TaskId) => `${TASKS}/${id}/comments`,
  TASK_COMMENT: (id: TaskId, commentId: CommentId) => `${TASKS}/${id}/comments/${commentId}`,
  TASK_EVENTS: (id: TaskId) => `${TASKS}/${id}/events`,
  TASK_ATTACHMENTS: (id: TaskId) => `${TASKS}/${id}/attachments`,
  TASK_ATTACHMENT: (id: TaskId, fileId: string) => `${TASKS}/${id}/attachments/${fileId}`,
  TASK_STATUSES: `${API_VERSION}/task-statuses`,
  // BOARDS API (ADR-0029)
  BOARDS: BOARDS,
  BOARD_BY_ID: (id: BoardId) => `${BOARDS}/${id}`,
  BOARD_EVENTS: (id: BoardId) => `${BOARDS}/${id}/events`,
  BOARD_PROJECTS: (id: BoardId) => `${BOARDS}/${id}/projects`,
  BOARD_MEMBERS: (id: BoardId) => `${BOARDS}/${id}/members`,
  BOARD_MEMBER: (boardId: BoardId, userId: UserId) => `${BOARDS}/${boardId}/members/${userId}`,
  LEAVE_BOARD: (id: BoardId) => `${BOARDS}/${id}/leave`,
  BOARD_TASKS: (id: BoardId) => `${BOARDS}/${id}/tasks`,
  // SEARCH API (ADR-0030)
  SEARCH: `${API_VERSION}/search`,
  // USERS API
  CURRENT_USER: USERS_ME,
  UPLOAD_AVATAR: `${USERS_ME}/avatar`,
  USER_TASKS: `${USERS_ME}/tasks`,
  USERS_ME_EMAIL_NOTIFICATIONS: `${USERS_ME}/email-notifications`,
  USER_BY_ID: (id: UserId) => `${USERS}/${id}`,
  // NOTIFICATIONS API (ADR-0038)
  NOTIFICATIONS: NOTIFICATIONS,
  NOTIFICATIONS_UNREAD_COUNT: `${NOTIFICATIONS}/unread-count`,
  NOTIFICATIONS_READ_ALL: `${NOTIFICATIONS}/read-all`,
  NOTIFICATION: (id: string) => `${NOTIFICATIONS}/${id}`,
  // FILES API
  FILE: (id: string) => `${FILES}/${id}`,
  // ADMIN API: service administrator only (ADR-0014)
  ADMIN_SETTINGS: ADMIN_SETTINGS,
  ADMIN_MAIL: ADMIN_MAIL,
  ADMIN_TEST_MAIL: `${ADMIN_MAIL}/test`,
  ADMIN_USERS: ADMIN_USERS,
  ADMIN_USER: (id: UserId) => `${ADMIN_USERS}/${id}`,
  ADMIN_PASSWORD_RESET_LINK: (id: UserId) => `${ADMIN_USERS}/${id}/password-reset-link`,
};

/** File URL for `<img>` and links: avatars are served without sign-in (getFile in the contract). */
export const fileUrl = (id: string): string => `${API_URL}${API_ROUTES.FILE(id)}`;
