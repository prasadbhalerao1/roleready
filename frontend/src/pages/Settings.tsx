/**
 * @file AI provider settings: use RoleReady's default AI, or bring your own key (Gemini, OpenAI, Claude, Groq,
 * OpenRouter, or a local Ollama when running RoleReady locally).
 * Owns: the BYOK form, validation with the shared ByokSchema, and explaining exactly where the key goes.
 * Does not: send the key anywhere on save; it travels only as a header on the AI requests, to our own /api.
 * States: default provider, custom provider saved, validation error, cleared.
 * A11y: radio group with legend for the mode; labelled inputs; password field for the key; status after saving.
 */
import { useState, type SubmitEvent } from "react";
import {
  BYOK_PROVIDERS,
  BYOK_PROVIDER_INFO,
  ByokSchema,
  type Byok,
} from "@roleready/shared/schemas/byok";
import { Button } from "../components/ui/Button.tsx";
import { Alert } from "../components/ui/Feedback.tsx";
import { Field, Select, TextInput } from "../components/ui/Field.tsx";
import { useSettingsStore } from "../store/settings-store.ts";

type Provider = (typeof BYOK_PROVIDERS)[number];

/**
 * Validates the form with the shared schema.
 * @param provider - Provider.
 * @param model - Model name.
 * @param apiKey - Key text (may be empty for Ollama).
 * @returns Valid settings, or an error message.
 */
function validateByok(provider: Provider, model: string, apiKey: string): Byok | string {
  const key = apiKey.trim();
  const parsed = ByokSchema.safeParse({ provider, model, ...(key ? { apiKey: key } : {}) });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Check the values.";
  if (BYOK_PROVIDER_INFO[provider].needsKey && !key)
    return `${BYOK_PROVIDER_INFO[provider].label} needs an API key.`;
  return parsed.data;
}

/**
 * Form starting values from saved settings.
 * @param byok - Saved settings.
 * @returns Provider, model and key.
 */
function initialForm(byok: Byok | null): { provider: Provider; model: string; apiKey: string } {
  return byok
    ? { provider: byok.provider, model: byok.model, apiKey: byok.apiKey ?? "" }
    : { provider: "gemini", model: BYOK_PROVIDER_INFO.gemini.exampleModel, apiKey: "" };
}

/**
 * Which provider is active and where the key goes.
 * @param props - Saved settings.
 * @param props.byok - Saved settings or null.
 */
function CurrentProvider({ byok }: { byok: Byok | null }) {
  return (
    <Alert
      title={
        byok
          ? `Using your ${BYOK_PROVIDER_INFO[byok.provider].label} (${byok.model})`
          : "Using RoleReady's default AI"
      }
    >
      {byok
        ? "Your key stays in this browser tab (sessionStorage) and is sent only with AI requests. Our server forwards it to the provider and never stores or logs it."
        : "If the default AI is busy, RoleReady falls back to keyword matching and a template summary, and labels them."}
    </Alert>
  );
}

/**
 * Provider picker.
 * @param props - Value and change handler.
 * @param props.value - Selected provider.
 * @param props.onChange - Called with the new provider.
 */
function ProviderSelect({
  value,
  onChange,
}: {
  value: Provider;
  onChange: (next: Provider) => void;
}) {
  return (
    <Field label="Provider">
      {(control) => (
        <Select
          {...control}
          value={value}
          onChange={(e) => {
            onChange(BYOK_PROVIDERS.find((p) => p === e.target.value) ?? "gemini");
          }}
        >
          {BYOK_PROVIDERS.map((p) => (
            <option key={p} value={p}>
              {BYOK_PROVIDER_INFO[p].label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/**
 * API key input, or the Ollama note when no key is needed.
 * @param props - Field props.
 * @param props.needsKey - Whether the provider needs a key.
 * @param props.value - Key text.
 * @param props.onChange - Updates the key.
 * @param props.error - Validation message.
 */
function KeyField({
  needsKey,
  value,
  onChange,
  error,
}: {
  needsKey: boolean;
  value: string;
  onChange: (key: string) => void;
  error: string | undefined;
}) {
  if (!needsKey)
    return (
      <p className="text-sm text-ink-muted">
        Ollama runs on your machine, so it works only when RoleReady itself runs locally. The hosted
        site refuses it.
      </p>
    );
  return (
    <Field
      label="API key"
      hint="Stored only in this tab. Close the tab to forget it."
      error={error}
    >
      {(control) => (
        <TextInput
          {...control}
          type="password"
          autoComplete="off"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
          }}
          spellCheck={false}
        />
      )}
    </Field>
  );
}

/** The bring-your-own-key form. */
function ByokForm() {
  const { byok, setByok } = useSettingsStore();
  const [initial] = useState(() => initialForm(byok));
  const [provider, setProvider] = useState<Provider>(initial.provider);
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState(initial.apiKey);
  const [error, setError] = useState<string | undefined>();
  const [saved, setSaved] = useState<string | null>(null);
  const info = BYOK_PROVIDER_INFO[provider];

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const checked = validateByok(provider, model, apiKey);
    if (typeof checked === "string") {
      setError(checked);
      return;
    }
    setError(undefined);
    setByok(checked);
    setSaved(`Saved. AI features now use ${info.label} (${checked.model}) in this tab.`);
  };

  return (
    <form
      onSubmit={save}
      noValidate
      className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6"
    >
      <h2 className="text-lg font-semibold text-ink">Bring your own key</h2>
      <ProviderSelect
        value={provider}
        onChange={(next) => {
          setProvider(next);
          setModel(BYOK_PROVIDER_INFO[next].exampleModel);
        }}
      />
      <Field label="Model" hint={`For example ${info.exampleModel}`}>
        {(control) => (
          <TextInput
            {...control}
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
            }}
            spellCheck={false}
            autoCapitalize="none"
          />
        )}
      </Field>
      <KeyField needsKey={info.needsKey} value={apiKey} onChange={setApiKey} error={error} />
      {error && !info.needsKey ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save for this tab</Button>
        {byok ? (
          <Button
            variant="ghost"
            onClick={() => {
              setByok(null);
              setApiKey("");
              setSaved("Cleared. Using RoleReady's default AI.");
            }}
          >
            Use default AI
          </Button>
        ) : null}
      </div>
      <p role="status" className="text-sm text-evidence">
        {saved ?? ""}
      </p>
    </form>
  );
}

/** Settings page. */
export default function Settings() {
  const byok = useSettingsStore((s) => s.byok);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <header>
        <p className="eyebrow">Settings</p>
        <h1 className="mt-1 font-display text-[clamp(2rem,3vw+1rem,3rem)] leading-tight font-semibold tracking-tight text-ink">
          AI provider
        </h1>
        <p className="mt-2 text-ink-muted">
          AI only extracts requirements from a job description and writes your briefing from
          computed facts. Levels, priorities and Proof Check results never come from AI.
        </p>
      </header>
      <CurrentProvider byok={byok} />
      <ByokForm />
    </div>
  );
}
