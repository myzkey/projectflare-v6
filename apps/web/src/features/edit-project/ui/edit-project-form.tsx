import {
  Button,
  Field,
  FieldRow,
  Form,
  Inline,
  Input,
  Panel,
  ProjectLookPicker,
  Text,
  Textarea,
} from "@projectflare/ui";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { projectColor, projectColorByName, projectColorNames, projectNs, useUpdateProject } from "@/entities/project";
import { ApiError, type Project } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { editProjectNs } from "../i18n";

/** Emojis offered for a project's icon; any other can be typed or pasted. */
const projectEmojis = [
  "🚀",
  "📱",
  "💻",
  "🌐",
  "🛠️",
  "⚙️",
  "🧪",
  "🐛",
  "📊",
  "📈",
  "💡",
  "🎯",
  "🎨",
  "✏️",
  "📝",
  "📚",
  "🔒",
  "☁️",
  "🔥",
  "⭐",
  "🌱",
  "🏠",
  "🛒",
  "🎮",
];

/**
 * The general settings of a project: its name, icon and colour, key, description and period (the project settings' first tab).
 * Project admins only (the server checks it too). `onDone` after saving or cancelling.
 */
export function EditProjectForm(props: { project: Project; onDone(): void }) {
  const { t } = useAppTranslation(editProjectNs);
  const { t: projectT } = useAppTranslation(projectNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const update = useUpdateProject(props.project.id);
  const [startsOn, setStartsOn] = useState(props.project.starts_on?.slice(0, 10) ?? "");
  const [dueOn, setDueOn] = useState(props.project.due_on?.slice(0, 10) ?? "");
  const periodError = startsOn && dueOn && dueOn < startsOn ? t("periodRule") : null;
  const savedKey = props.project.key ?? "";
  const [key, setKey] = useState(savedKey);
  // Told at the field: the rule while typing, "taken" after the server says so.
  const [takenKey, setTakenKey] = useState<string | null>(null);
  // A project without a key yet (it gets one when saved) may leave it empty.
  const keyError =
    (key || savedKey) && !/^[A-Z][A-Z0-9]{1,5}$/.test(key) ? t("keyRule") : takenKey === key ? t("keyTaken") : null;
  const keyChanged = key !== savedKey;
  const [icon, setIcon] = useState(props.project.icon ?? "");
  const [color, setColor] = useState(props.project.color ?? "");

  return (
    <Form
      aria-label={t("edit")}
      onSubmit={(event) => {
        event.preventDefault();
        if (periodError || keyError) return;
        const data = new FormData(event.currentTarget);
        update.mutate(
          {
            name: String(data.get("name") ?? "").trim(),
            ...(key ? { key } : {}),
            icon: icon || null,
            color: color || null,
            description: String(data.get("description") ?? ""),
            startsOn: startsOn || null,
            dueOn: dueOn || null,
          },
          {
            onSuccess: () => {
              notify.success(t("saved"));
              props.onDone();
            },
            onError: (error) => {
              const code = error instanceof ApiError ? error.code : null;
              if (code === "project_key_taken") return setTakenKey(key);
              if (code === "invalid_project_key") return notify.error(t("keyRule"));
              if (code === "invalid_project_icon") return notify.error(t("iconRule"));
              notify.error(t("failed", { message: code ?? String(error) }));
            },
          },
        );
      }}
    >
      <Panel icon={<Pencil />} title={t("general")}>
        <Text size="sm" tone="subtle">
          {t("help")}
        </Text>
        <Field label={projectT("name")}>
          <Input name="name" required={true} defaultValue={props.project.name} />
        </Field>
        <ProjectLookPicker
          iconLabel={t("icon")}
          colorLabel={t("color")}
          noneLabel={t("none")}
          emojis={projectEmojis}
          colors={projectColorNames.map((name) => ({
            value: name,
            label: t(`colors.${name}`),
            color: projectColorByName[name],
          }))}
          icon={icon}
          color={color}
          fallbackColor={projectColor(props.project.id)}
          onIconChange={setIcon}
          onColorChange={setColor}
        />
        <Field label={t("otherIcon")} hint={t("otherIconHelp")}>
          <Input
            width="date"
            maxLength={16}
            spellCheck={false}
            value={projectEmojis.includes(icon) ? "" : icon}
            onChange={(event) => setIcon(event.currentTarget.value.trim())}
          />
        </Field>
        <Field
          label={t("key")}
          hint={
            keyChanged && !keyError ? t("keyChangeWarning", { key }) : t("keyHelp", { example: `${key || "MOB"}-1` })
          }
          error={keyError}
        >
          <Input
            name="key"
            required={Boolean(savedKey)}
            width="date"
            maxLength={6}
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={keyError ? true : undefined}
            value={key}
            onChange={(event) => setKey(event.currentTarget.value.toUpperCase().trim())}
          />
        </Field>
        <Field label={projectT("description")}>
          <Textarea name="description" defaultValue={props.project.description ?? ""} />
        </Field>
        <FieldRow>
          <Field label={projectT("startsOn")}>
            <Input type="date" value={startsOn} onChange={(event) => setStartsOn(event.currentTarget.value)} />
          </Field>
          <Field label={projectT("dueOn")} error={periodError}>
            <Input
              type="date"
              value={dueOn}
              min={startsOn || undefined}
              onChange={(event) => setDueOn(event.currentTarget.value)}
            />
          </Field>
        </FieldRow>
      </Panel>

      <Inline justify="end">
        <Button variant="secondary" onClick={props.onDone}>
          {commonT("cancel")}
        </Button>
        <Button type="submit" disabled={update.isPending || Boolean(periodError) || Boolean(keyError)}>
          {commonT("save")}
        </Button>
      </Inline>
    </Form>
  );
}
