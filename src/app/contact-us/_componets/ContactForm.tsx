"use client";

import {
  Mail,
  Phone,
  Tag,
  User,
  MessageSquare,
  Check,
  Pencil,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import ReCAPTCHA from "react-google-recaptcha";
import { motion, type BezierDefinition } from "framer-motion";
import toast from "react-hot-toast";
import type { ContactContent } from "@/src/lib/contact-page";
import {
  emptyValues,
  type FormField,
  type PublicForm,
} from "@/src/lib/forms/types";
import PhoneField from "@/src/common/components/form/PhoneField";
import {
  digitsOnly,
  fieldError,
  formErrors,
  isNumericFieldName,
} from "@/src/lib/forms/validation";

const EASE: BezierDefinition = [0.22, 1, 0.36, 1];

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: {
    duration: 0.6,
    delay,
    ease: EASE,
  },
});

const inputClass =
  "h-[62px] w-full rounded-2xl border border-white/10 bg-slate-900 px-5 text-[14px] text-white placeholder:text-slate-500 transition-all duration-200 focus:border-cyan-400/60 focus:bg-slate-800/90 focus:outline-none focus:ring-2 focus:ring-cyan-400/20";

const textareaClass =
  "w-full resize-none rounded-2xl border border-white/10 bg-slate-900 py-5 pl-11 pr-5 text-[14px] text-white placeholder:text-slate-500 transition-all duration-200 focus:border-cyan-400/60 focus:bg-slate-800/90 focus:outline-none focus:ring-2 focus:ring-cyan-400/20";

const NAME_ICONS: Record<string, LucideIcon> = {
  name: User,
  email: Mail,
  phone: Phone,
  topic: Tag,
  message: MessageSquare,
};

function iconFor(field: FormField): LucideIcon {
  if (NAME_ICONS[field.name]) return NAME_ICONS[field.name];
  if (field.type === "email") return Mail;
  if (field.type === "tel") return Phone;
  if (field.type === "textarea") return MessageSquare;
  return Pencil;
}

type ContactFormProps = {
  form: PublicForm;
  content: ContactContent["contactForm"] & { intro?: string };
  /** Where the form posts. Defaults to the Contact page endpoint. */
  endpoint?: string;
};

export default function ContactForm({
  form: definition,
  content,
  endpoint = "/api/contact",
}: ContactFormProps) {
  const recaptchaRef = useRef<ReCAPTCHA>(null);

  const fields = definition.fields;
  const [form, setForm] = useState<Record<string, string | boolean>>(() =>
    emptyValues(fields),
  );

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const setError = (name: string, message: string) =>
    setErrors((prev) => {
      if ((prev[name] ?? "") === message) return prev;
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name } = e.target;
    const field = fields.find((f) => f.name === name);
    let value: string | boolean =
      e.target instanceof HTMLInputElement && e.target.type === "checkbox"
        ? e.target.checked
        : e.target.value;

    // Numeric fields keep digits only; tell the visitor why a key was ignored.
    if (field && typeof value === "string" && isNumericFieldName(field.name)) {
      const digits = digitsOnly(value);
      if (digits !== value) {
        setError(name, `${field.label} must contain numbers only.`);
        value = digits;
      } else if (errors[name]) {
        setError(name, fieldError(field, value));
      }
    } else if (field && errors[name]) {
      setError(name, fieldError(field, value));
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePhoneChange = (field: FormField, value: string) => {
    if (errors[field.name]) setError(field.name, fieldError(field, value));
    setForm((prev) => ({ ...prev, [field.name]: value }));
  };

  const handleBlur = (field: FormField) =>
    setError(field.name, fieldError(field, form[field.name]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const found = formErrors(fields, form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error("Please correct the highlighted fields.");
      return;
    }

    if (!captchaToken) {
      toast.error("Please verify that you are not a robot.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          captchaToken,
        }),
      });

      const data = await res.json();

      if (data.success) {
        toast.custom(
          () => (
            <div className="relative w-full max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white px-4 py-4 sm:px-5 shadow-xl">
              <div className="flex items-center gap-3">
                <Check
                  className="h-7 w-7 shrink-0 text-emerald-600"
                  strokeWidth={3}
                />

                <p className="min-w-0 text-left text-sm font-medium text-gray-900 break-words">
                  Thank you! Your message has been sent successfully.
                </p>
              </div>

              {/* Progress Bar */}
              <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-200">
                <div className="h-full bg-green-500 animate-[toast-progress_4s_linear_forwards]" />
              </div>
            </div>
          ),
          {
            duration: 4000,
          },
        );

        setForm(emptyValues(fields));
        setErrors({});

        setCaptchaToken(null);
        recaptchaRef.current?.reset();
      } else {
        toast.error(data.message || "Failed to send message.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="relative bg-transparent py-12 lg:py-20">
      <div className="mx-auto max-w-[1320px] px-6 lg:px-10">
        <motion.div className="mb-14 text-center" {...fadeUp(0)}>
          <span className="inline-block rounded-full border border-cyan-300/30 bg-cyan-300/10 px-5 py-1.5 text-[11px] font-bold uppercase tracking-[0.3em] text-cyan-300">
            {content.badge}
          </span>

          <h2 className="mt-5 text-[38px] font-bold text-white sm:text-[46px]">
            {content.titleNormal}{" "}
            <span className="bg-gradient-to-r from-fuchsia-300 to-pink-400 bg-clip-text text-transparent">
              {content.titleHighlight}
            </span>
          </h2>
          {content.intro && (
            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-300">
              {content.intro}
            </p>
          )}
        </motion.div>

        <motion.div
          className="relative"
          initial={{ opacity: 0, y: 60 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{
            duration: 0.7,
            ease: EASE,
          }}
        >
          <div className="pointer-events-none absolute -inset-px rounded-[2.25rem] bg-gradient-to-br from-cyan-400/30 via-fuchsia-500/20 to-pink-500/30 blur-sm" />

          <div className="pointer-events-none absolute -inset-[3px] rounded-[2.35rem] bg-gradient-to-br from-cyan-400/15 via-transparent to-pink-400/15 blur-md" />

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mb-20 relative z-10 space-y-5 rounded-[2.25rem] border border-white/10 bg-slate-950/95 p-6 shadow-[0_40px_100px_rgba(0,0,0,0.6)] backdrop-blur-xl md:p-10 lg:p-14"
          >
            <div className="pointer-events-none absolute left-0 top-0 h-60 w-60 rounded-full bg-cyan-400/8 blur-3xl" />

            <div className="pointer-events-none absolute bottom-0 right-0 h-60 w-60 rounded-full bg-fuchsia-500/8 blur-3xl" />

            {!definition.isActive ? (
              <p className="rounded-2xl border border-white/10 bg-slate-900 px-5 py-6 text-center text-sm text-slate-300">
                This form is currently unavailable. Please reach out using the
                contact details on this page.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {fields.map((field) => {
                  const Icon = iconFor(field);
                  const wrapper = `relative ${field.width === "full" ? "lg:col-span-2" : ""}`;
                  const value = form[field.name];
                  const error = errors[field.name];
                  const errorId = `${field.name}-error`;
                  const a11y = {
                    "aria-invalid": !!error,
                    "aria-describedby": error ? errorId : undefined,
                    onBlur: () => handleBlur(field),
                  };
                  const message = error ? (
                    <p
                      id={errorId}
                      role="alert"
                      className="mt-2 pl-2 text-xs font-medium text-red-400"
                    >
                      {error}
                    </p>
                  ) : null;
                  const invalid = error
                    ? " border-red-500/70! focus:border-red-500/70! focus:ring-red-500/20!"
                    : "";

                  if (field.type === "textarea") {
                    return (
                      <div key={field.name} className={wrapper}>
                        <Icon
                          size={15}
                          className="absolute left-5 top-5 text-slate-500"
                        />
                        <textarea
                          rows={6}
                          name={field.name}
                          placeholder={field.placeholder || field.label}
                          value={String(value ?? "")}
                          onChange={handleChange}
                          className={textareaClass + invalid}
                          required={field.required}
                          {...a11y}
                        />
                        {message}
                      </div>
                    );
                  }

                  if (field.type === "checkbox") {
                    return (
                      <label
                        key={field.name}
                        className={`${wrapper} flex cursor-pointer items-center gap-3 text-sm text-slate-300`}
                      >
                        <input
                          type="checkbox"
                          name={field.name}
                          checked={value === true}
                          onChange={handleChange}
                          required={field.required}
                          className="h-5 w-5 accent-cyan-400"
                          {...a11y}
                        />
                        <span>{field.label}</span>
                        {message}
                      </label>
                    );
                  }

                  if (field.type === "select") {
                    return (
                      <div key={field.name} className={wrapper}>
                        <Icon
                          size={15}
                          className="pointer-events-none absolute left-5 top-[31px] -translate-y-1/2 text-slate-500"
                        />
                        <select
                          name={field.name}
                          value={String(value ?? "")}
                          onChange={handleChange}
                          className={`${inputClass} pl-11${invalid}`}
                          required={field.required}
                          {...a11y}
                        >
                          <option value="" disabled>
                            {field.placeholder || field.label}
                          </option>
                          {field.options?.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                        {message}
                      </div>
                    );
                  }

                  if (field.type === "tel") {
                    return (
                      <div key={field.name} className={wrapper}>
                        <PhoneField
                          name={field.name}
                          value={String(value ?? "")}
                          onChange={(next) => handlePhoneChange(field, next)}
                          onBlur={() => handleBlur(field)}
                          onNonDigit={() =>
                            setError(
                              field.name,
                              `${field.label} must contain numbers only.`,
                            )
                          }
                          placeholder={field.placeholder || field.label}
                          required={field.required}
                          invalid={!!error}
                          describedBy={error ? errorId : undefined}
                          boxClassName={inputClass}
                          inputClassName={invalid}
                        />
                        {message}
                      </div>
                    );
                  }

                  return (
                    <div key={field.name} className={wrapper}>
                      <Icon
                        size={15}
                        className="absolute left-5 top-[31px] -translate-y-1/2 text-slate-500"
                      />
                      <input
                        type={field.type}
                        inputMode={
                          isNumericFieldName(field.name) ? "numeric" : undefined
                        }
                        name={field.name}
                        placeholder={field.placeholder || field.label}
                        value={String(value ?? "")}
                        onChange={handleChange}
                        maxLength={field.maxLength}
                        className={`${inputClass} pl-11${invalid}`}
                        required={field.required}
                        {...a11y}
                      />
                      {message}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />

            <div className="flex flex-col items-center justify-between gap-8 pt-2 lg:flex-row">
              <ReCAPTCHA
                ref={recaptchaRef}
                sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!}
                onChange={(token) => setCaptchaToken(token)}
                theme="dark"
              />

              <div className="flex gap-4">
                <motion.button
                  type="submit"
                  disabled={loading || !definition.isActive}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.97 }}
                  className="relative overflow-hidden rounded-full bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-600 px-10 py-4 font-bold text-white shadow-lg shadow-fuchsia-500/30 transition-all duration-300 hover:shadow-fuchsia-500/50 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <span className="relative z-10">
                    {loading ? "Sending…" : content.submitButtonText}
                  </span>

                  <span className="absolute inset-0 -translate-x-full animate-[shimmer_2.4s_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                </motion.button>

                <motion.button
                  type="reset"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setForm(emptyValues(fields));
                    setErrors({});

                    setCaptchaToken(null);
                    recaptchaRef.current?.reset();
                  }}
                  className="rounded-full border border-cyan-400/50 bg-transparent px-10 py-4 font-bold text-cyan-300 transition-all duration-300 hover:border-cyan-400 hover:bg-cyan-400 hover:text-slate-950"
                >
                  {content.clearButtonText}
                </motion.button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </section>
  );
}
