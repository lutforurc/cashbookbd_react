// src/pages/NoAccess.tsx
import React from "react";
import { useLocation, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import routes from "../../services/appRoutes";
import { formatDayMonthYear } from "../../utils/utils-functions/formatDate";

export default function NoAccess() {
  const location = useLocation();
  const { t } = useTranslation();
  const from = (location.state as any)?.from;
  const quotaType = (location.state as any)?.quota_type;
  const quotaLimit = (location.state as any)?.quota_limit;
  const currentUsage = (location.state as any)?.current_usage;

  // httpService redirects here with a query string rather than router state,
  // because it navigates with window.location and has no router to hand.
  const params = new URLSearchParams(location.search);
  const reason = (location.state as any)?.reason ?? params.get("reason");

  const subscription = useSelector((s: any) => s.subscription?.current);
  const status = (location.state as any)?.status ?? subscription?.status;

  const isSubscriptionQuota = reason === "subscription_quota";
  const isSubscription = reason === "subscription";

  // ISO on the wire, day-first on screen -- the same dates the banner shows,
  // and grace_period_end_at arrives as a full timestamp that must not print one.
  const endedOn = subscription?.end_date ? formatDayMonthYear(subscription.end_date) : null;
  const graceEndedOn = subscription?.grace_period_end_at
    ? formatDayMonthYear(subscription.grace_period_end_at)
    : null;

  const title = isSubscriptionQuota
    ? t("shellUi.noAccessPlanLimitTitle")
    : isSubscription
      ? t("shellUi.noAccessSubExpiredTitle")
      : t("shellUi.noAccessDeniedTitle");

  const description = isSubscriptionQuota
    ? quotaType === "users"
      ? t("shellUi.noAccessUserLimit")
      : quotaType === "branches"
        ? t("shellUi.noAccessBranchLimit")
        : t("shellUi.noAccessLimit")
    : isSubscription
      ? [
          endedOn
            ? t("shellUi.noAccessSubEndedOn", { date: endedOn })
            : t("shellUi.noAccessSubExpired"),
          graceEndedOn ? t("shellUi.noAccessGraceEndedOn", { date: graceEndedOn }) : "",
          t("shellUi.noAccessSubRestore"),
        ]
          .filter(Boolean)
          .join(" ")
      : t("shellUi.noAccessDenied");

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-lg  p-6 text-center ">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-gray-600">{description}</p>
        {from && (
          <p className="mt-1 text-xs text-gray-500">
            {t("shellUi.noAccessRequested")} <span className="font-medium">{from}</span>
          </p>
        )}
        {isSubscriptionQuota && quotaLimit ? (
          <p className="mt-1 text-xs text-gray-500">
            {t("shellUi.noAccessUsage")} <span className="font-medium">{currentUsage}</span> /{" "}
            <span className="font-medium">{quotaLimit}</span>
          </p>
        ) : null}
        {isSubscription && status && (
          <p className="mt-1 text-xs text-gray-500">
            {t("shellUi.noAccessStatus")} <span className="font-medium">{status}</span>
          </p>
        )}

        <div className="mt-4 flex items-center justify-center gap-4">
          {/* No "Go to Dashboard" for a blocked subscription — the dashboard is
              one of the screens that is closed, so offering it sends the user
              on a round trip back to this page. */}
          {!isSubscription && (
            <Link to="/dashboard" className="text-blue-600 hover:underline">
              {t("uiLabel.Go to Dashboard")}
            </Link>
          )}
          {(isSubscription || isSubscriptionQuota) && (
            <>
              <Link to={routes.my_subscription} className="text-blue-600 hover:underline">
                {t("uiLabel.My Subscription")}
              </Link>
              <Link to={routes.subscription_payment_submit} className="text-blue-600 hover:underline">
                {t("uiLabel.Submit Payment")}
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
