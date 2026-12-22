import { ApiError } from "@/shared/api";
import { useAppTranslation } from "@/shared/i18n";
import { memberNs } from "../i18n";

const known = [
  "forbidden",
  "owner_required",
  "last_owner",
  "already_member",
  "invalid_email",
  "invitation_email_mismatch",
  "invitation_not_found",
] as const;

/** A readable message for a failed member or invitation request. */
export function useMemberErrorMessage() {
  const { t } = useAppTranslation(memberNs);
  return (error: unknown) => {
    const code = error instanceof ApiError ? error.code : null;
    const match = known.find((candidate) => candidate === code);
    return match ? t(`error.${match}`) : error instanceof Error ? error.message : String(error);
  };
}
