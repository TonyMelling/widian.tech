"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

/**
 * The Book a Demo enquiry form. It posts straight from the browser to Widian's form in Mycel (D-038), which
 * validates it again, ignores robots and repeat sends, and records the enquiry before replying. A success
 * state is shown only after Mycel confirms the enquiry is saved.
 */

type Kind = "demo" | "question";
type Errors = Partial<Record<"name" | "email" | "organisation" | "role" | "phone" | "message" | "form", string>>;

const KINDS: [Kind, string][] = [
  ["demo", "Arrange a demonstration"],
  ["question", "Ask a question"],
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The same checks Mycel makes, so most mistakes are caught before sending. */
export function checkEnquiry(v: Record<string, string>, kind: Kind): Errors {
  const e: Errors = {};
  if (!v.name?.trim()) e.name = "Enter your name.";
  if (!EMAIL.test(v.email?.trim() ?? "")) e.email = "Enter a work email address, such as name@organisation.co.uk.";
  if (!v.organisation?.trim()) e.organisation = "Enter your organisation.";
  if (v.phone?.trim() && !/^[+\d][\d\s()-]{5,}$/.test(v.phone.trim())) e.phone = "Enter a phone number using digits, spaces and an optional +.";
  if (kind === "question" && !v.message?.trim()) e.message = "Enter your question.";
  return e;
}

const FIELD =
  "mt-2 block w-full rounded-sm border border-hairline bg-white px-3.5 py-3 text-base text-navy outline-none transition-colors focus:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy aria-[invalid=true]:border-ember-hover";

export function DemoRequestForm({ endpoint, contactEmail }: { endpoint: string; contactEmail: string | null }) {
  const [kind, setKind] = useState<Kind>("demo");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [started] = useState(() => Date.now());
  const summary = useRef<HTMLDivElement>(null);
  const thanks = useRef<HTMLHeadingElement>(null);

  const fail = (next: Errors) => {
    setErrors(next);
    // Move focus to the summary so screen-reader and keyboard users hear what to fix.
    requestAnimationFrame(() => summary.current?.focus());
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries([...new FormData(event.currentTarget)].map(([k, v]) => [k, String(v)]));
    const local = checkEnquiry(values, kind);
    if (Object.keys(local).length) return fail(local);

    setBusy(true);
    setErrors({});
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, kind, started, page: window.location.href }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; fields?: Errors; error?: string };
      if (res.ok && body.ok) {
        setSent(true);
        requestAnimationFrame(() => thanks.current?.focus());
      } else {
        fail({ ...(body.fields ?? {}), form: res.status === 429 ? body.error : "Your enquiry has not been sent. Please check the details below and try again." });
      }
    } catch {
      fail({ form: "Your enquiry has not been sent because the connection failed. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="mt-10 border-t-2 border-ember pt-6">
        <h2 ref={thanks} tabIndex={-1} className="font-display text-2xl font-bold text-navy outline-none">
          Thank you. Your enquiry has been sent.
        </h2>
        <p className="mt-3 text-base leading-relaxed text-text-secondary">
          Someone from Widian will reply to the email address you gave.
        </p>
      </div>
    );
  }

  const listed = (Object.entries(errors) as [keyof Errors, string][]).filter(([k]) => k !== "form");

  return (
    <form onSubmit={submit} noValidate className="mt-10 space-y-6" aria-describedby="enquiry-privacy">
      {(errors.form || listed.length > 0) && (
        <div ref={summary} tabIndex={-1} role="alert" className="border-l-2 border-ember-hover bg-grey p-5 outline-none">
          <p className="font-semibold text-navy">{errors.form ?? "Please check the following:"}</p>
          {listed.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-navy">
              {listed.map(([k, message]) => (
                <li key={k}>
                  <a className="underline" href={`#enquiry-${k}`}>
                    {message}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <fieldset>
        <legend className="text-[15px] font-semibold text-navy">What would you like to do?</legend>
        <div className="mt-3 flex flex-wrap gap-3">
          {KINDS.map(([value, label]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-hairline px-4 py-3 text-[15px] text-navy has-[:checked]:border-navy has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-navy)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy"
            >
              <input type="radio" name="kind-choice" value={value} checked={kind === value} onChange={() => setKind(value)} className="accent-ember" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-6 md:grid-cols-2">
        <Field name="name" label="Name" autoComplete="name" error={errors.name} required />
        <Field name="email" label="Work email" type="email" autoComplete="email" error={errors.email} required />
        <Field name="organisation" label="Organisation" autoComplete="organization" error={errors.organisation} required />
        <Field name="role" label="Role" autoComplete="organization-title" error={errors.role} />
      </div>
      <Field name="phone" label="Phone" type="tel" autoComplete="tel" error={errors.phone} />
      <Field
        name="message"
        label={kind === "question" ? "Your question" : "What would you like to see?"}
        hint="Please do not include resident information, special-category data, defect evidence or incident details."
        error={errors.message}
        required={kind === "question"}
        multiline
      />

      {/* Left empty by people; robots fill it in and their sends are discarded. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="enquiry-company_website">Leave this empty</label>
        <input id="enquiry-company_website" name="company_website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-4 border-t border-hairline pt-6 md:flex-row md:items-center md:gap-6">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex shrink-0 items-center justify-center rounded-sm bg-ember px-7 whitespace-nowrap py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-ember-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-wait disabled:opacity-70"
        >
          {busy ? "Sending…" : "Send enquiry"}
        </button>
        <p id="enquiry-privacy" className="text-sm leading-relaxed text-text-secondary">
          We use these details to reply to your enquiry. See the{" "}
          <Link className="font-semibold text-navy underline" href="/privacy">
            Privacy Notice
          </Link>
          .{contactEmail ? (
            <>
              {" "}Prefer email? Write to{" "}
              <a className="font-semibold text-navy underline" href={`mailto:${contactEmail}`}>
                {contactEmail}
              </a>
              .
            </>
          ) : null}
        </p>
      </div>
    </form>
  );
}

function Field({ name, label, error, hint, type = "text", required, multiline, autoComplete }: { name: string; label: string; error?: string; hint?: string; type?: string; required?: boolean; multiline?: boolean; autoComplete?: string }) {
  const id = `enquiry-${name}`;
  const described = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  const props = { id, name, required, autoComplete, "aria-invalid": error ? true : undefined, "aria-describedby": described, className: FIELD };
  return (
    <div>
      <label htmlFor={id} className="text-[15px] font-semibold text-navy">
        {label} {!required && <span className="font-normal text-text-secondary">(optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-ember-hover">
          {error}
        </p>
      )}
      {multiline ? <textarea {...props} rows={5} maxLength={4000} /> : <input {...props} type={type} maxLength={name === "phone" ? 40 : 200} />}
    </div>
  );
}
