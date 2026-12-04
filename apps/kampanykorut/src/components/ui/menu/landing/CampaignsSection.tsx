import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { t } from "i18next";
import { useRef, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { CAMPAIGNS_HUB_PATH } from "../../campaignPage/campaignsHub.data";
import { Heading } from "../../Heading";
import { sortCampaigns } from "../campaignSelector/campaignSelector.utils";
import { CampaignCard } from "./CampaignCard";
import type { Campaign } from "./types";
import { MARQUEE_COPIES, useMarquee } from "./useMarquee";

const emptySubscribe = () => () => { };

interface CampaignsSectionProps {
  campaigns: Campaign[];
  onOpenCampaign: (campaign: Campaign) => void;
}

export function CampaignsSection({
  campaigns,
  onOpenCampaign,
}: CampaignsSectionProps) {
  const trackRef = useRef<HTMLUListElement>(null);
    const isClient = useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false,
    );
  const marquee = useMarquee(trackRef, campaigns.length);

  if (campaigns.length === 0) {
    return null;
  }

  const sortedCampaigns = sortCampaigns(campaigns, "year");
    const copies = isClient ? MARQUEE_COPIES : 1;
    const loop = Array.from({ length: copies }, () => sortedCampaigns).flat();

  return (
    <section
      className="py-12"
      aria-roledescription="carousel"
      aria-label={t("landing.campaigns.heading")}
    >
      <div className="mx-auto mb-5 flex max-w-6xl items-center justify-between gap-4 px-6">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <Heading level={2} color="white">
                        {t("landing.campaigns.heading")}
                    </Heading>
                    <Link
                        to={CAMPAIGNS_HUB_PATH}
                        className="text-sm font-bold text-blue-400 hover:text-blue-300"
                    >
                        {t("landing.campaigns.allLink")} →
                    </Link>
                </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            iconOnly
            onClick={marquee.togglePlaying}
            aria-label={t(
              marquee.playing
                ? "landing.campaigns.pause"
                : "landing.campaigns.play",
            )}
            aria-pressed={!marquee.playing}
          >
            <Icon
              name={marquee.playing ? "pause-fill" : "play-fill"}
              color="currentColor"
            />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconOnly
            onClick={marquee.previous}
            aria-label={t("landing.campaigns.previous")}
          >
            <Icon name="chevron-left" color="currentColor" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconOnly
            onClick={marquee.next}
            aria-label={t("landing.campaigns.next")}
          >
            <Icon name="chevron-right" color="currentColor" />
          </Button>
        </div>
      </div>
      <div className="overflow-x-clip [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        <ul
          ref={trackRef}
          {...marquee.trackHandlers}
          className="relative flex w-max touch-pan-y py-1 will-change-transform select-none"
        >
          {loop.map((campaign, index) => {
            const isClone = index >= sortedCampaigns.length;
            return (
              <li
                key={`${campaign.id}-${index}`}
                aria-hidden={isClone || undefined}
                className="w-[78vw] shrink-0 pr-4 sm:w-[316px]"
              >
                <CampaignCard
                  campaign={campaign}
                  onOpen={onOpenCampaign}
                  isClone={isClone}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
