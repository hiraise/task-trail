import { isProjectArchived, type Project } from "@/domain/models/Project";
import { ArchiveTag, HighlightedText, MembersAvatarList } from "@/presentation/shared";
import { useProjectMembers } from "@/presentation/shared/hooks";
import { pluralizeTasks } from "@/shared/utils/pluralizeTasks";

import styles from "./ProjectCard.module.css";

interface ProjectCardProps {
  project: Project;
  /** A search query to highlight in the name (ADR-0030) */
  highlight?: string;
}

export function ProjectCard({ project, highlight }: ProjectCardProps) {
  const { data: members = [] } = useProjectMembers(project.id);

  return (
    <div className={styles.cardContainer}>
      <div className={styles.cardTextWrapper}>
        {isProjectArchived(project) && <ArchiveTag />}
        <h4 className={styles.title}>
          <HighlightedText text={project.name} highlight={highlight} />
        </h4>
        <p className="body-reg-2">{project.description}</p>
      </div>
      <div className={styles.infoWrapper}>
        {members.length > 0 && (
          <MembersAvatarList users={members} bgColor="var(--card-background)" variant="standard" />
        )}
        <span className="caption-reg">{pluralizeTasks(project.tasksCount)}</span>
      </div>
    </div>
  );
}
