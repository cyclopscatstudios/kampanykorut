import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import classNames from "classnames";
import { t } from "i18next";
import { useRef } from "react";
import { Heading } from "../../Heading";
import { sortCampaigns } from "../campaignSelector/campaignSelector.utils";
import { CampaignCard } from "./CampaignCard";
import type { Campaign } from "./types";
import { useCarouselAutoplay } from "./useCarouselAutoplay";

interface CampaignsSectionProps {
  campaigns: Campaign[];
  onOpenCampaign: (campaign: Campaign) => void;
}

export function CampaignsSection({
  campaigns,
  onOpenCampaign,
}: CampaignsSectionProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const carousel = useCarouselAutoplay(trackRef, campaigns.length);

  if (campaigns.length === 0) {
    return null;
  }

  const sortedCampaigns = sortCampaigns(campaigns, "year");
  const { atStart, atEnd } = carousel.edges;
  const scrollable = !(atStart && atEnd);

  return (
    <section
      className="mx-auto max-w-6xl px-6 py-12"
      aria-roledescription="carousel"
      aria-label={t("landing.campaigns.heading")}
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <Heading level={2} color="white">
          {t("landing.campaigns.heading")}
        </Heading>
        {scrollable && (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              iconOnly
              onClick={carousel.togglePlaying}
              aria-label={t(
                carousel.playing
                  ? "landing.campaigns.pause"
                  : "landing.campaigns.play",
              )}
              aria-pressed={!carousel.playing}
            >
              <Icon
                name={carousel.playing ? "pause-fill" : "play-fill"}
                color="currentColor"
              />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconOnly
              onClick={carousel.previous}
              disabled={atStart}
              aria-label={t("landing.campaigns.previous")}
            >
              <Icon name="chevron-left" color="currentColor" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconOnly
              onClick={carousel.next}
              disabled={atEnd}
              aria-label={t("landing.campaigns.next")}
            >
              <Icon name="chevron-right" color="currentColor" />
            </Button>
          </div>
        )}
      </div>
      <ul
        ref={trackRef}
        {...carousel.trackHandlers}
        className={classNames(
          "-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          !atStart &&
            !atEnd &&
            "[mask-image:linear-gradient(to_right,transparent,black_48px,black_calc(100%-48px),transparent)]",
          atStart &&
            !atEnd &&
            "[mask-image:linear-gradient(to_right,black_calc(100%-48px),transparent)]",
          !atStart &&
            atEnd &&
            "[mask-image:linear-gradient(to_right,transparent,black_48px)]",
        )}
      >
        {sortedCampaigns.map((campaign) => (
          <li
            key={campaign.id}
            className="w-[78%] shrink-0 snap-start sm:w-[300px]"
          >
            <CampaignCard campaign={campaign} onOpen={onOpenCampaign} />
          </li>
        ))}
      </ul>
    </section>
  );
}
