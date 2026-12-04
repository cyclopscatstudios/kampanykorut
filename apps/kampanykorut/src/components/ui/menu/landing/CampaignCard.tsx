import { Text } from "@shared/ui/Text";
import { Link, useViewTransitionState } from "react-router-dom";
import { campaignPagePath } from "../../campaignPage/campaignPage.data";
import { Heading } from "../../Heading";
import { CampaignChips, NewBadge } from "../campaignSelector/CampaignChips";
import { isNewCampaign } from "../campaignSelector/campaignSelector.utils";
import type { Campaign } from "./types";

interface CampaignCardProps {
  campaign: Campaign;
  onOpen: (campaign: Campaign) => void;
  isClone?: boolean;
}

export function CampaignCard({
  campaign,
  onOpen,
  isClone = false,
}: CampaignCardProps) {
  const to = campaignPagePath(campaign.id);
  const isOpening = useViewTransitionState(to);

  return (
    <Link
      to={to}
      viewTransition
      tabIndex={isClone ? -1 : undefined}
      onClick={() => onOpen(campaign)}
      className="group flex h-full flex-col overflow-hidden rounded-md border border-blue-500/30 bg-[rgba(148,163,184,0.05)] text-left transition-[border-color,background-color,scale] duration-200 ease-out-strong hover:border-blue-400 hover:bg-[rgba(148,163,184,0.1)] active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 touch-manipulation"
    >
      <div className="overflow-hidden">
        <img
          src={`/images/${campaign.route}/${campaign.campaignBanner}`}
          alt={campaign.label}
          width={1672}
          height={941}
          loading="lazy"
          decoding="async"
          style={{
            viewTransitionName:
              isOpening && !isClone ? "campaign-banner" : undefined,
          }}
          className="h-auto w-full object-contain transition-[scale] duration-300 ease-out-strong group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-col gap-2 p-4">
        <span className="flex items-center gap-2">
                    {isClone ? (
                        <span className="font-display text-xl font-bold tracking-tight text-white">
                            {campaign.label}
                        </span>
                    ) : (
                        <Heading level={3} color="white" className="text-xl! lg:text-xl!">
                            {campaign.label}
                        </Heading>
                    )}
          {isNewCampaign(campaign) && <NewBadge />}
        </span>
        <CampaignChips campaign={campaign} />
        <Text as="p" color="gray" size="sm" className="line-clamp-2">
          {campaign.description}
        </Text>
      </div>
    </Link>
  );
}
