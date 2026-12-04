import {
    getRaceMatchupCandidates,
    type RaceCandidateView,
    type RaceView,
} from "@shared/domain";
import { useTranslate } from "@shared/logic/hooks/useTranslateLang";
import classNames from "classnames";
import i18next from "i18next";

function Candidate({
  candidate,
  reverse,
}: {
  candidate: RaceCandidateView;
  reverse?: boolean;
}) {
  const locale = i18next.language === "en" ? "en-US" : "hu-HU";
  return (
    <div
      className={classNames(
        "flex min-w-0 items-center gap-3",
        reverse && "flex-row-reverse text-right",
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-14 shrink-0 items-center justify-center rounded-full border-4 bg-[#1d2840] text-base font-extrabold text-slate-50"
        style={{ borderColor: candidate.color }}
      >
        {candidate.initials}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-2xl leading-8 font-extrabold text-slate-50 md:text-3xl md:leading-9">
          {`${candidate.share.toLocaleString(locale, { maximumFractionDigits: 1 })}%`}
        </span>
        <span className="truncate text-sm font-semibold text-slate-300">
          {candidate.name}
        </span>
      </span>
    </div>
  );
}

export function RaceMatchup({ race }: { race: RaceView }) {
  const t = useTranslate();
  const { player, rivals, rival } = getRaceMatchupCandidates(race);
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Candidate candidate={player} />
        <span className="text-xs font-bold text-slate-500">
          {t("politicalDashboard.race.versus")}
        </span>
        {rival && <Candidate candidate={rival} reverse />}
      </div>
      <div
        aria-hidden="true"
        className="relative flex h-4 w-full overflow-hidden rounded-full"
      >
        {[player, ...rivals].map((candidate) => (
          <span
            key={candidate.id}
            className="block h-full"
            style={{
              width: `${candidate.share}%`,
              backgroundColor: candidate.color,
            }}
          />
        ))}
        <span className="absolute top-0 left-[calc(50%-1px)] h-full w-0.5 bg-slate-50" />
      </div>
    </div>
  );
}
