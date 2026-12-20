import { resolveWorktreeRepositorySelection } from "@t3tools/client-runtime/state/thread-repositories";
import {
  CommandId,
  DEFAULT_PROVIDER_INTERACTION_MODE,
  MessageId,
  ThreadId,
  type ThreadLaunchIssue,
} from "@t3tools/contracts";
import { trimMessageText } from "@t3tools/shared/model";

import { useNowMinuteMs } from "../../lib/clock";
import { makeTurnCommandMetadata } from "../../lib/commandMetadata";
import {
  newTaskModelOptions,
  resolveNewTaskModel,
  serverConfigForCwd,
} from "../../lib/modelOptions";
import { useProjects } from "../../state/entities";
import { useBranches } from "../../state/queries";
import type { QueuedThreadMessage } from "../../state/thread-outbox";
import { useStickyComposerModelSelection } from "../../state/use-composer-drafts";
import { useWorktreeRepositoryChoices } from "../../state/use-worktree-repository-choices";
import { resolveNewTaskDraftWorkspace } from "../threads/new-task-context-presentation";
import { resolveProjectThreadCreationBranch } from "../threads/projectThreadCreationValidation";
import { resolveNewThreadRuntimeMode } from "../threads/thread-settings-options";
import { useNewTaskProjectDefaults } from "../threads/use-new-task-project-defaults";
import type { IssueParams } from "./issueParams";

/**
 * A new thread on the issue's project with what a new task there starts with: its model,
 * permissions and workspace. `build` is null until a worktree's base branch is known.
 */
export function useIssueThreadLaunch(params: IssueParams) {
  const project =
    useProjects().find(
      (candidate) =>
        candidate.environmentId === params.environmentId && candidate.id === params.projectId,
    ) ?? null;
  const defaults = useNewTaskProjectDefaults(project);
  const stickySelection = useStickyComposerModelSelection();
  const now = useNowMinuteMs();
  const branches = useBranches({
    environmentId: project?.environmentId ?? null,
    cwd: project?.workspaceRoot || null,
  });
  const repositoryChoices = useWorktreeRepositoryChoices(project);
  if (project === null) return { project, build: null };

  const config = serverConfigForCwd(defaults.serverConfig, project.workspaceRoot);
  const isGitRepo = branches.data?.isRepo ?? true;
  const workspace = resolveNewTaskDraftWorkspace({
    selection: undefined,
    canChooseWorkspace: !defaults.isScratch,
    defaultMode: defaults.defaultWorkspaceMode,
    defaultModeSettled: defaults.defaultWorkspaceModeSettled,
    isGitRepo,
    tracksGitRepositories: repositoryChoices.tracksGitRepositories,
    branches: branches.data?.refs ?? [],
    projectCwd: project.workspaceRoot,
  });
  const settings = defaults.projectSettings.settings;
  const modelSelection = resolveNewTaskModel(
    newTaskModelOptions({
      config,
      projectId: project.id,
      draftSelection: null,
      projectDefaultSelection: settings.defaultModelSelection,
      stickySelection,
    }),
    now,
  );
  const worktree = workspace.mode === "worktree";
  if (modelSelection === null || (worktree && isGitRepo && workspace.branch === null)) {
    return { project, build: null };
  }
  const repositories = worktree
    ? resolveWorktreeRepositorySelection({
        choices: repositoryChoices.choices,
        chosen: workspace.repositories,
      }).strategyRepositories
    : undefined;

  const build = (text: string, issue: ThreadLaunchIssue): QueuedThreadMessage => {
    const metadata = makeTurnCommandMetadata();
    return {
      environmentId: project.environmentId,
      threadId: ThreadId.make(metadata.threadId),
      messageId: MessageId.make(metadata.messageId),
      commandId: CommandId.make(metadata.commandId),
      text: trimMessageText(text),
      attachments: [],
      modelSelection,
      runtimeMode: resolveNewThreadRuntimeMode(
        undefined,
        settings.defaultRuntimeMode,
        config?.managedPolicy,
      ),
      interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
      creation: {
        projectId: project.id,
        projectTitle: project.title,
        projectCwd: project.workspaceRoot,
        workspaceMode: workspace.mode,
        // A local thread takes the checkout as it is when the outbox sends it.
        branch: resolveProjectThreadCreationBranch({
          workspaceMode: workspace.mode,
          selectedBranch: workspace.branch,
          currentCheckoutBranch: null,
        }),
        worktreePath: worktree ? null : workspace.worktreePath,
        ...(isGitRepo && settings.newWorktreesStartFromOrigin ? { startFromOrigin: true } : {}),
        ...(repositories === undefined
          ? {}
          : { repositories: repositories.map((repository) => repository.path) }),
        ...(worktree && !isGitRepo ? { startsFromRepositoryDefaults: true } : {}),
        issue,
      },
      createdAt: metadata.createdAt,
    };
  };
  return { project, build };
}
