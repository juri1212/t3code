import { useAtomValue } from "@effect/atom-react";
import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  canStartIssueThread,
  issueThreadPrompt,
  threadLaunchIssue,
} from "@t3tools/client-runtime/issue-threads";
import {
  AuthOrchestrationOperateScope,
  threadIssueKeysEqual,
  type EnvironmentId,
  type IssueDetail,
  type IssueRef,
  type ThreadLaunchIssue,
} from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { MessageSquarePlusIcon } from "lucide-react";
import { msg, T, useGT, useMessages } from "gt-react";
import { useRef } from "react";

import {
  composerDraftHasUserContent,
  type DraftId,
  useComposerDraftStore,
} from "~/composerDraftStore";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useRightPanelStore } from "~/rightPanelStore";
import { readThreadShell } from "~/state/entities";
import { environmentPresentations } from "~/state/presentation";
import { useEnvironmentScope } from "~/state/session";
import { buildDraftThreadRouteParams } from "~/threadRoutes";

import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { toastManager } from "../ui/toast";

/** The unsent draft already started on this issue, so starting again returns to it. */
function findIssueDraft(environmentId: EnvironmentId, issue: ThreadLaunchIssue) {
  const store = useComposerDraftStore.getState();
  for (const [draftId, draft] of Object.entries(store.draftThreadsByThreadKey)) {
    if (
      draft.environmentId === environmentId &&
      draft.promotedTo == null &&
      draft.linkedIssue !== undefined &&
      threadIssueKeysEqual(draft.linkedIssue, issue) &&
      composerDraftHasUserContent(store.getComposerDraft(draftId as DraftId)) &&
      readThreadShell(scopeThreadRef(draft.environmentId, draft.threadId)) === null
    ) {
      return { draftId: draftId as DraftId, threadId: draft.threadId };
    }
  }
  return null;
}

/**
 * Opens a draft thread on the issue with the issue beside it. The draft starts with a short prompt
 * naming the issue, and its first send creates the thread linked to it.
 */
export function IssueStartThreadButton({
  environmentId,
  reference,
  issue: detail,
}: {
  environmentId: EnvironmentId;
  reference: IssueRef;
  issue: Pick<IssueDetail, "host" | "url" | "displayKey" | "title" | "writable">;
}) {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const newThread = useNewThreadHandler();
  const canOperate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const linksOnLaunch = useAtomValue(
    environmentPresentations.serverConfigsAtom,
    (configs) => configs.get(environmentId)?.environment.capabilities.issueThreadLaunch === true,
  );
  const starting = useRef(false);
  if (!canStartIssueThread({ linksOnLaunch, writable: detail.writable, canOperate })) return null;

  const start = async () => {
    const issue = threadLaunchIssue(reference, detail);
    const existing = findIssueDraft(environmentId, issue);
    const opened =
      existing ??
      (await newThread(scopeProjectRef(environmentId, reference.projectId), {
        prompt: issueThreadPrompt(detail),
      }).catch(() => null));
    if (opened === null) {
      toastManager.add({ type: "error", title: m(msg("Could not open a thread for this issue")) });
      return;
    }
    useComposerDraftStore.getState().setDraftThreadContext(opened.draftId, { linkedIssue: issue });
    useRightPanelStore.getState().openIssue(scopeThreadRef(environmentId, opened.threadId), {
      environmentId,
      projectId: issue.projectId,
      tracker: issue.tracker,
      host: issue.host,
      scope: issue.scope,
      key: issue.key,
      url: issue.url,
    });
    if (existing !== null) {
      await navigate({
        to: "/draft/$draftId",
        params: buildDraftThreadRouteParams(existing.draftId),
      });
    }
  };

  return (
    <SharedTooltipTrigger
      render={
        <Button
          size="xs"
          variant="default"
          aria-label={gt`Work on issue`}
          onClick={() => {
            if (starting.current) return;
            starting.current = true;
            void start().finally(() => {
              starting.current = false;
            });
          }}
        >
          <MessageSquarePlusIcon aria-hidden className="size-3.5" />
          <span className="@max-[26rem]/issue-header:hidden">
            <T>Work on issue</T>
          </span>
        </Button>
      }
      label={gt`Start a thread on ${{ issue: detail.displayKey }} with the issue beside it`}
    />
  );
}
