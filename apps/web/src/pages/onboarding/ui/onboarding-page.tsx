import { Brand, Button, ChoiceList, Field, FocusScreen, Form, Inline, Input, Select, Text } from "@projectflare/ui";
import { useState } from "react";
import { useCreateProject, useProjects, useSession, useUpdateProfile, useUpdateWorkspace } from "@/entities/project";
import { InviteForm } from "@/features/invite-member";
import { useCompleteOnboarding, useOnboarding, useRemoveSampleProject } from "@/features/onboarding";
import { ApiError } from "@/shared/api";
import { isLocale, localeNames, supportedLocales, useAppTranslation, useLocale } from "@/shared/i18n";
import { navigate } from "@/shared/routing";
import { onboardingPageNs } from "../i18n";

/** The names a fresh installation's organization starts with (migrations/0001_initial.sql, migrations-postgres). */
const startingNames = new Set(["ProjectFlare Demo", "ProjectFlare"]);

type Step = "organization" | "sample" | "project" | "invite";

/**
 * The first owner's walk-through of a fresh installation, before anything else: the organization's name and their
 * own, what to do with the sample project, a first project and invitations. Each step but the first can be skipped;
 * the "getting started" list on the overview keeps what is left.
 */
export function OnboardingPage() {
  const { t } = useAppTranslation(onboardingPageNs);
  const { locale, setLocale } = useLocale();
  const { me, workspace } = useSession();
  const workspaceId = workspace?.id ?? null;
  const { onboarding } = useOnboarding(workspaceId);
  const { projects } = useProjects();
  const sample = projects.find((project) => project.id === onboarding?.sample_project_id) ?? null;
  // The sample step is decided once, so removing the sample does not renumber the steps.
  const [steps] = useState<Step[]>(() =>
    sample ? ["organization", "sample", "project", "invite"] : ["organization", "project", "invite"],
  );
  const [index, setIndex] = useState(0);
  const [keepSample, setKeepSample] = useState(true);
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);
  const [invited, setInvited] = useState<string[]>([]);
  const [draftEmail, setDraftEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const updateWorkspace = useUpdateWorkspace(workspaceId);
  const updateProfile = useUpdateProfile();
  const removeSample = useRemoveSampleProject(workspaceId);
  const createProject = useCreateProject();
  const complete = useCompleteOnboarding(workspaceId);
  const step = steps[index] ?? "organization";
  const saving =
    updateWorkspace.isPending ||
    updateProfile.isPending ||
    removeSample.isPending ||
    createProject.isPending ||
    complete.isPending;

  const fail = (failure: unknown) =>
    setError(t("failed", { message: failure instanceof ApiError ? failure.code : String(failure) }));
  const next = () => {
    setError(null);
    setIndex((current) => Math.min(current + 1, steps.length - 1));
  };
  const back = () => {
    setError(null);
    setIndex((current) => Math.max(current - 1, 0));
  };
  const finish = () => {
    // An address typed and never sent would otherwise be lost without a word.
    if (step === "invite" && draftEmail) return setError(t("unsentInvite"));
    setError(null);
    complete.mutate(undefined, {
      onSuccess: () => {
        const opened = createdProjectId ?? (keepSample ? sample?.id : null) ?? null;
        if (opened) navigate({ view: "overview", projectId: opened, taskId: null });
        else navigate({ view: "projects", projectId: null, taskId: null });
      },
      onError: fail,
    });
  };

  const progress = {
    step: index + 1,
    total: steps.length,
    label: t("progress", { step: index + 1, total: steps.length }),
  };
  const brand = <Brand name="ProjectFlare" />;
  const navigation = (primary: { label: string; submit?: boolean; onClick?(): void }, skippable = false) => (
    <Inline gap="sm" justify="between">
      {index > 0 ? (
        <Button variant="ghost" disabled={saving} onClick={back}>
          {t("back")}
        </Button>
      ) : (
        <span />
      )}
      <Inline gap="sm">
        {skippable && (
          <Button variant="secondary" disabled={saving} onClick={index === steps.length - 1 ? finish : next}>
            {t("skip")}
          </Button>
        )}
        <Button type={primary.submit ? "submit" : "button"} disabled={saving} onClick={primary.onClick}>
          {saving ? t("saving") : primary.label}
        </Button>
      </Inline>
    </Inline>
  );
  const errorText = error && (
    <Text size="sm" tone="danger">
      {error}
    </Text>
  );

  if (step === "organization") {
    return (
      <FocusScreen brand={brand} title={t("organizationTitle")} progress={progress} wide={true} mascot={true}>
        <Text tone="muted">{t("organizationHelp")}</Text>
        <Form
          aria-label={t("organizationTitle")}
          onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const name = String(data.get("organization") ?? "").trim();
            const yourName = String(data.get("yourName") ?? "").trim();
            try {
              if (name && name !== workspace?.name) await updateWorkspace.mutateAsync({ name });
              if (yourName && yourName !== me?.name) await updateProfile.mutateAsync({ name: yourName });
              next();
            } catch (failure) {
              fail(failure);
            }
          }}
        >
          {/* First, so the rest of the walk-through is read in it. Kept for this browser, like Personal settings. */}
          <Field label={t("language")} hint={t("languageHelp")}>
            <Select
              value={locale}
              onChange={(event) => {
                const next = event.currentTarget.value;
                if (isLocale(next)) setLocale(next);
              }}
            >
              {supportedLocales
                .filter((option) => option !== "pseudo")
                .map((option) => (
                  <option key={option} value={option}>
                    {localeNames[option]}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label={t("organizationName")}>
            <Input
              name="organization"
              required={true}
              maxLength={80}
              placeholder={t("organizationPlaceholder")}
              defaultValue={workspace && !startingNames.has(workspace.name) ? workspace.name : ""}
            />
          </Field>
          <Field label={t("yourName")} hint={t("yourNameHelp")}>
            <Input name="yourName" required={true} maxLength={80} defaultValue={me?.name ?? ""} />
          </Field>
          {errorText}
          {navigation({ label: t("next"), submit: true })}
        </Form>
      </FocusScreen>
    );
  }

  if (step === "sample") {
    return (
      <FocusScreen brand={brand} title={t("sampleTitle")} progress={progress} wide={true}>
        <Text tone="muted">{t("sampleHelp", { name: sample?.name ?? "" })}</Text>
        <ChoiceList
          label={t("sampleChoice")}
          value={keepSample ? "keep" : "remove"}
          options={[
            { value: "keep", label: t("keepSample") },
            { value: "remove", label: t("removeSample") },
          ]}
          onChange={(value) => setKeepSample(value === "keep")}
        />
        {errorText}
        {navigation({
          label: t("next"),
          onClick: () => {
            // Already gone (removed, then back here): nothing more to do.
            if (keepSample || !sample) return next();
            removeSample.mutate(undefined, { onSuccess: next, onError: fail });
          },
        })}
      </FocusScreen>
    );
  }

  if (step === "project") {
    return (
      <FocusScreen brand={brand} title={t("projectTitle")} progress={progress} wide={true}>
        <Text tone="muted">{t("projectHelp")}</Text>
        <Form
          aria-label={t("projectTitle")}
          onSubmit={(event) => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
            if (!name) return;
            createProject.mutate(
              { name },
              {
                onSuccess: (project) => {
                  setCreatedProjectId(project.id);
                  next();
                },
                onError: fail,
              },
            );
          }}
        >
          <Field label={t("projectName")}>
            <Input name="name" required={true} maxLength={80} placeholder={t("projectPlaceholder")} />
          </Field>
          {errorText}
          {/* A project made here already counts: going back and on does not make a second one. */}
          {createdProjectId
            ? navigation({ label: t("next"), onClick: next })
            : navigation({ label: t("next"), submit: true }, true)}
        </Form>
      </FocusScreen>
    );
  }

  return (
    <FocusScreen brand={brand} title={t("inviteTitle")} progress={progress} wide={true}>
      <Text tone="muted">{t("inviteHelp")}</Text>
      <InviteForm
        workspaceId={workspaceId}
        defaultProjectId={createdProjectId}
        onDraftChange={(typed) => {
          setDraftEmail(typed);
          if (!typed) setError(null);
        }}
        onInvited={(email) => setInvited((current) => (current.includes(email) ? current : [...current, email]))}
      />
      {invited.length > 0 && (
        <Text size="sm">{t("invitedSoFar", { count: invited.length, emails: invited.join(", ") })}</Text>
      )}
      {errorText}
      {navigation({ label: t("finish"), onClick: finish })}
    </FocusScreen>
  );
}
