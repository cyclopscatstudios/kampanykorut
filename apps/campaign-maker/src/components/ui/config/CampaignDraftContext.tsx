import { StorageEngine } from "@shared/logic/application/StorageEngine";
import { useEffect, useMemo, useState } from "react";
import { container } from "tsyringe";
import type { SessionKey } from "../../../logic/application/SessionKey";
import {
  type CampaignDraft,
  CampaignDraftContext,
  type CampaignDraftContextValue,
  createEmptyCampaignDraft,
  loadCampaignDraft,
} from "./campaignDraft";

export function CampaignDraftProvider({
  draftId,
  children,
}: {
  draftId: string;
  children: React.ReactNode;
}) {
  const storage = useMemo(
    () => container.resolve<StorageEngine<SessionKey>>(StorageEngine),
    [],
  );
  const [draft, setDraft] = useState<CampaignDraft>(
    () => loadCampaignDraft(storage, draftId) ?? createEmptyCampaignDraft(),
  );

  useEffect(() => {
    storage.setItem("draft", JSON.stringify(draft), "localStorage", draftId);
  }, [storage, draftId, draft]);

  const value = useMemo<CampaignDraftContextValue>(
    () => ({
      draft,
      updateDraft: (patch) => setDraft((prev) => ({ ...prev, ...patch })),
    }),
    [draft],
  );

  return (
    <CampaignDraftContext.Provider value={value}>
      {children}
    </CampaignDraftContext.Provider>
  );
}
