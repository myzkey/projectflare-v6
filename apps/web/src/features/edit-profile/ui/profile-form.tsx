import { Avatar, Button, Field, Form, Inline, Input, Panel, Stack, StaticField, Text } from "@projectflare/ui";
import { UserRound } from "lucide-react";
import { useState } from "react";
import { useSession, useUpdateProfile } from "@/entities/project";
import { ApiError } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { editProfileNs } from "../i18n";

/** The signed-in person's name, which they can change, and their email from Cloudflare Access. */
export function ProfileForm() {
  const { t } = useAppTranslation(editProfileNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { me } = useSession();
  const update = useUpdateProfile();
  const [name, setName] = useState(me?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);

  return (
    <Panel icon={<UserRound />} title={t("title")}>
      <Inline gap="sm">
        <Avatar name={name || me?.email || "?"} size="lg" />
        <Stack gap="none">
          <Text weight="semibold" truncate={true}>
            {name || me?.email}
          </Text>
          <Text size="xs" tone="subtle" truncate={true}>
            {me?.email}
          </Text>
        </Stack>
      </Inline>
      <Form
        aria-label={t("title")}
        onSubmit={(event) => {
          event.preventDefault();
          update.mutate(
            { name },
            {
              onSuccess: (saved) => {
                setName(saved.name);
                notify.success(t("saved"));
              },
              onError: (error) =>
                error instanceof ApiError && error.code === "invalid_name"
                  ? setNameError(t("invalidName"))
                  : notify.error(error),
            },
          );
        }}
      >
        <Field label={t("name")} hint={t("nameHint")} error={nameError}>
          <Input
            name="name"
            required={true}
            maxLength={80}
            aria-invalid={nameError ? true : undefined}
            value={name}
            onChange={(event) => {
              setName(event.currentTarget.value);
              setNameError(null);
            }}
          />
        </Field>
        {/* The email comes from Cloudflare Access and cannot be changed here: plain text, not a field. */}
        <StaticField label={t("email")} value={me?.email ?? ""} hint={t("emailHint")} />
        <div>
          <Button type="submit" disabled={update.isPending || !name.trim() || name.trim() === (me?.name ?? "").trim()}>
            {commonT("save")}
          </Button>
        </div>
      </Form>
    </Panel>
  );
}
