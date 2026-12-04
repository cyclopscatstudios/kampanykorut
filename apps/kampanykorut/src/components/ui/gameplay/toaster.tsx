import type {
    BootstrapIcon,
    FocusOutcome,
    PoliticalFocus,
} from "@shared/types";
import { Icon } from "@shared/ui/Icon";
import classNames from "classnames";
import { t } from "i18next";
import { toast, type ToastOptions } from "react-hot-toast";

export type ToastType = "Success" | "Error" | "Normal" | "Focus";

export type FocusToastStatus = "selected" | FocusOutcome;

export interface FocusToastOptions extends ToastOptions {
    status?: FocusToastStatus;
    onClick?: () => void;
}

type FocusEyebrowKey =
    | "toaster.focusSelectedEyebrow"
    | "toaster.focusCompletedEyebrow"
    | "toaster.focusFailedEyebrow";

const focusToastVariant: Record<
    FocusToastStatus,
    {
        card: string;
        emblem: string;
        badge: string;
        badgeIcon: BootstrapIcon;
        eyebrow: string;
        eyebrowKey: FocusEyebrowKey;
        duration: number;
    }
> = {
    selected: {
        card: "border-blue-400/40 bg-linear-to-r from-[#1c2a4d] to-[#161e30]",
        emblem: "bg-blue-500/35 text-blue-50 shadow-[inset_0_0_0_3px_#54a2ff]",
        badge: "bg-amber-300 text-slate-900",
        badgeIcon: "flag-fill",
        eyebrow: "text-amber-300",
        eyebrowKey: "toaster.focusSelectedEyebrow",
        duration: 3000,
    },
    completed: {
        card: "border-green-400/50 bg-linear-to-r from-[#152d2a] to-[#161e30]",
        emblem: "bg-green-400/18 text-green-300 shadow-[inset_0_0_0_3px_#4ade80]",
        badge: "bg-green-400 text-green-950",
        badgeIcon: "check-lg",
        eyebrow: "text-green-300",
        eyebrowKey: "toaster.focusCompletedEyebrow",
        duration: 5000,
    },
    failed: {
        card: "border-red-400/55 bg-linear-to-r from-[#311924] to-[#161e30]",
        emblem: "bg-red-500/20 text-red-200 shadow-[inset_0_0_0_3px_#f87171]",
        badge: "bg-red-400 text-red-950",
        badgeIcon: "x-lg",
        eyebrow: "text-red-300",
        eyebrowKey: "toaster.focusFailedEyebrow",
        duration: 6500,
    },
};

export const toaster = (
  label: string,
  type?: ToastType,
  options?: ToastOptions,
) => {
  switch (type) {
    case "Focus":
      return focusToast({ title: label }, options);
    case "Success":
      return toast.success(label, options);
    case "Error":
      return toast.error(label, options);
    case "Normal":
      return toast(label, options);
    default:
      return toast(label, options);
  }
};

export const focusToast = (
  focus: Pick<PoliticalFocus, "title"> &
    Partial<Pick<PoliticalFocus, "summary" | "icon">>,
    options?: FocusToastOptions,
) => {
    const { status = "selected", onClick, ...toastOptions } = options ?? {};
    const variant = focusToastVariant[status];

    return toast.custom(
        (current) => {
            const content = (
                <>
                    <span className="relative inline-flex shrink-0">
                        <span
                            className={classNames(
                                "inline-flex size-12 items-center justify-center rounded-full",
                                variant.emblem,
                            )}
                        >
                            <Icon
                                name={focus.icon ?? "signpost-split-fill"}
                                size={focus.icon?.startsWith("/") ? 48 : 22}
                                color="currentColor"
                                className="rounded-full"
                            />
                        </span>
                        <span
                            className={classNames(
                                "absolute -bottom-1 -right-1 inline-flex size-5 items-center justify-center rounded-full shadow-[0_0_0_2px_#161e30]",
                                variant.badge,
                            )}
                        >
                            <Icon name={variant.badgeIcon} size={10} color="currentColor" />
                        </span>
          </span>
                    <div className="min-w-0 flex-1">
                        <p
                            className={classNames(
                                "m-0 text-xs font-bold uppercase tracking-wide",
                                variant.eyebrow,
                            )}
                        >
                            {t(variant.eyebrowKey)}
            </p>
                        <p className="m-0 text-base font-bold leading-snug text-slate-50">
                            {focus.title}
                        </p>
                        {focus.summary && (
                            <p className="m-0 mt-0.5 text-sm leading-snug text-slate-300">
                                {focus.summary}
                            </p>
                        )}
                    </div>
                    {onClick && (
                        <span
                            aria-hidden="true"
                            className="shrink-0 self-center text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-200"
                        >
                            <Icon name="chevron-right" size={16} color="currentColor" />
                        </span>
          )}
                </>
            );

            return (
                <div
                    role={status === "failed" ? "alert" : "status"}
                    data-testid={`focusToast-${status}`}
                    className={classNames(
                        "pointer-events-auto flex w-[min(25rem,calc(100vw-2rem))] items-start gap-1 overflow-hidden rounded-xl border shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all duration-300",
                        variant.card,
                        current.visible
                            ? "translate-y-0 opacity-100"
                            : "-translate-y-2 opacity-0",
                    )}
                >
                    {onClick ? (
                        <button
                            type="button"
                            onClick={() => {
                                toast.dismiss(current.id);
                                onClick();
                            }}
                            className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-3 pr-2 text-left transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 focus-visible:outline-none"
                        >
                            {content}
                        </button>
                    ) : (
                        <div className="flex min-w-0 flex-1 items-center gap-3 p-3 pr-2">
                            {content}
                        </div>
                    )}
                    <button
                        type="button"
                        aria-label={t("toaster.dismiss")}
                        onClick={() => toast.dismiss(current.id)}
                        className="m-1.5 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
                    >
                        <Icon name="x-lg" size={12} color="currentColor" />
                    </button>
        </div>
            );
        },
        { duration: variant.duration, ...toastOptions },
  );
};
