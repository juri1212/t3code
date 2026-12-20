import { issueThreadPrompt, threadLaunchIssue } from "@t3tools/client-runtime/issue-threads";
import { type IssueDetail, ThreadId } from "@t3tools/contracts";
import { truncate } from "@t3tools/shared/String";
import { msg } from "gt-i18n";
import { useState } from "react";
import { type StackNavigationProp, useNavigation } from "nitro-ui-navigation";
import { Text, View } from "nitro-ui-renderer";

import { useMessages } from "../../i18n/messages.ts";
import { randomUUID } from "../../platform/native.ts";
import type { DetailRoutes } from "../../routes.ts";
import { type NewChatDraft, startNewChat } from "../../state/newChat.ts";
import { readEnvironmentReady } from "../../state/threadOutbox.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Pressable } from "../../ui/Pressable.tsx";
import { useTheme } from "../../ui/theme.ts";
import { CommentComposer } from "../forge/ForgeUI.tsx";
import { useNewChatContext } from "../newChat/newChatContext.ts";
import { type IssueParams, issueTarget } from "./issueAccess.ts";

/**
 * The issue's composer while it writes a new thread's first prompt instead of a comment. Sending
 * starts the thread linked to the issue, on the project's new-thread defaults, and opens it.
 */
export function IssueThreadComposer(props: {
  readonly params: IssueParams;
  readonly detail: IssueDetail;
  readonly bottomInset: number;
  readonly onClose: () => void;
}) {
  const m = useMessages();
  const theme = useTheme();
  const navigation = useNavigation<StackNavigationProp<DetailRoutes>>();
  const { environmentId, input } = issueTarget(props.params);
  const [draft] = useState<NewChatDraft>(() => ({
    threadId: ThreadId.make(randomUUID()),
    environmentId,
    projectId: props.params.projectId,
    workspaceMode: null,
    baseBranch: null,
    startFromOrigin: null,
    repositories: null,
  }));
  const context = useNewChatContext(draft);

  const send = async (text: string) => {
    const ready = readEnvironmentReady(environmentId);
    if (ready && context.branchesResult._tag === "Initial") {
      return m(msg("Still reading the project's branches."));
    }
    const result = await startNewChat({
      draft: { ...draft, workspaceMode: context.workspaceMode, baseBranch: context.baseBranch },
      text,
      attachments: [],
      currentBranch: context.currentBranch,
      isGitRepo: context.branchList === null && !ready ? null : context.isGitRepo,
      tracksGitRepositories: context.tracksGitRepositories,
      issue: threadLaunchIssue(input, props.detail),
    });
    if (result.failure !== null) return result.failure;
    props.onClose();
    navigation.push("Thread", {
      environmentId,
      threadId: draft.threadId,
      title: truncate(props.detail.title, 60),
      subtitle: context.project?.title ?? "",
    });
    return null;
  };

  return (
    <CommentComposer
      placeholder={m(msg("Describe what to do"))}
      initialText={issueThreadPrompt(props.detail)}
      bottomInset={props.bottomInset}
      header={
        <View
          layout={{
            flexDirection: "row",
            alignItems: "center",
            alignSelf: "flex-start",
            gap: 6,
            paddingLeft: 12,
            paddingRight: 4,
            minHeight: 30,
          }}
          style={{ background: theme.groupedCard, cornerRadius: 15 }}
        >
          <Icon name="plus.bubble" size={13} color={theme.secondary} />
          <Text fontSize={13} color={theme.secondary} numberOfLines={1}>
            {context.project === null
              ? m(msg("New thread"))
              : m(msg`New thread in ${{ project: context.project.title }}`)}
          </Text>
          <Pressable
            onPress={props.onClose}
            layout={{ width: 26, height: 26, justifyContent: "center", alignItems: "center" }}
          >
            <Icon name="xmark" size={12} color={theme.tertiary} />
          </Pressable>
        </View>
      }
      onSend={send}
    />
  );
}
