import { BUG_REPORT_GITHUB_REPO } from "@logic/application/bugReport/bugReportApi";
import { PRIVACY_PATH } from "@logic/application/privacyPath";
import { useTranslate } from "@shared/logic/hooks/useTranslateLang";
import type { IconName } from "@shared/types";
import { Icon } from "@shared/ui/Icon";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { Link } from "react-router-dom";

const CONTACT_EMAIL = "hello@kampanykorut.hu";
const GITHUB_URL = `https://github.com/${BUG_REPORT_GITHUB_REPO}`;

type ContactLink = {
  id: string;
  icon: IconName;
  label: string;
  hint: string;
  href: string;
  internal?: boolean;
};

interface ContactLinksProps {
  iconOnly?: boolean;
  className?: string;
}

export function ContactLinks({ iconOnly, className }: ContactLinksProps) {
  const t = useTranslate();

  const links: Array<ContactLink> = [
    {
      id: "email",
      icon: "envelope-fill",
      label: t("contact.email"),
      hint: t("contact.emailHint", { email: CONTACT_EMAIL }),
      href: `mailto:${CONTACT_EMAIL}`,
    },
    {
      id: "github",
      icon: "github",
      label: t("contact.github"),
      hint: t("contact.githubHint"),
      href: GITHUB_URL,
    },
    {
      id: "bug",
      icon: "bug-fill",
      label: t("contact.bug"),
      hint: t("contact.bugHint"),
      href: `${GITHUB_URL}/issues/new?labels=bug`,
    },
    {
      id: "privacy",
      icon: "shield-lock-fill",
      label: t("contact.privacy"),
      hint: t("contact.privacyHint"),
      href: PRIVACY_PATH,
      internal: true,
    },
  ];

  const linkClass = classNames(
    "inline-flex items-center gap-1.5 rounded-md text-slate-400 transition-colors hover:text-slate-100",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
    iconOnly ? "p-1.5" : "px-2 py-1 text-xs font-semibold",
  );

  return (
    <nav
      aria-label={t("contact.label")}
      className={classNames(
        "flex flex-wrap items-center justify-center",
        iconOnly ? "gap-1" : "gap-x-3 gap-y-1",
        className,
      )}
    >
      {links.map((link) => {
        const content = (
          <>
            <Icon
              name={link.icon}
              size={iconOnly ? 16 : 14}
              color="currentColor"
            />
            {!iconOnly && <span>{link.label}</span>}
          </>
        );
        return (
          <Tooltip key={link.id} content={link.hint}>
            {link.internal ? (
              <Link
                to={link.href}
                aria-label={iconOnly ? link.label : undefined}
                data-testid={`contact-${link.id}`}
                className={linkClass}
              >
                {content}
              </Link>
            ) : (
              <a
                href={link.href}
                target={link.id === "email" ? undefined : "_blank"}
                rel="noopener noreferrer"
                aria-label={iconOnly ? link.label : undefined}
                data-testid={`contact-${link.id}`}
                className={linkClass}
              >
                {content}
              </a>
            )}
          </Tooltip>
        );
      })}
    </nav>
  );
}
