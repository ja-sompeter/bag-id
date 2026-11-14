import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";
import { TAG_STATUS_LABEL, type TagStatus } from "@/lib/types";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "white";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-white shadow-sm hover:bg-accent-strong",
  secondary: "border border-line-strong bg-surface text-ink hover:border-ink/25 hover:bg-canvas",
  ghost: "text-body hover:bg-ink/[0.04] hover:text-ink",
  danger: "border border-danger/25 bg-danger-soft text-danger hover:bg-danger/10",
  white: "bg-white text-ink hover:bg-white/90",
};

const sizes: Record<Size, string> = {
  sm: "h-9 rounded-lg px-3.5 text-[13px]",
  md: "h-11 rounded-field px-4 text-sm",
  lg: "h-12 rounded-xl px-5 text-[15px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "inline-flex select-none items-center justify-center gap-2 font-medium transition-colors disabled:pointer-events-none disabled:opacity-60",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

type FieldExtras = {
  label: string;
  name: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
};

function FieldLabel({
  htmlFor,
  label,
  optional,
}: {
  htmlFor: string;
  label: string;
  optional?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="label">
      {label}
      {optional ? <span className="ml-1.5 font-normal text-muted">(optional)</span> : null}
    </label>
  );
}

function FieldNote({ hint, error, id }: { hint?: ReactNode; error?: string; id: string }) {
  if (error) {
    return (
      <p id={id} className="mt-1.5 text-xs font-medium text-danger">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={id} className="hint">
        {hint}
      </p>
    );
  }
  return null;
}

export function Input({
  label,
  hint,
  error,
  optional,
  className,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldExtras) {
  const inputId = id ?? props.name;
  const noteId = `${inputId}-note`;
  return (
    <div>
      <FieldLabel htmlFor={inputId!} label={label} optional={optional} />
      <input
        id={inputId}
        className={cn("field", error && "border-danger focus:border-danger focus:ring-danger/10", className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        {...props}
      />
      <FieldNote hint={hint} error={error} id={noteId} />
    </div>
  );
}

export function Textarea({
  label,
  hint,
  error,
  optional,
  className,
  id,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldExtras) {
  const inputId = id ?? props.name;
  const noteId = `${inputId}-note`;
  return (
    <div>
      <FieldLabel htmlFor={inputId!} label={label} optional={optional} />
      <textarea
        id={inputId}
        className={cn(
          "field min-h-[104px] resize-y leading-relaxed",
          error && "border-danger focus:border-danger focus:ring-danger/10",
          className,
        )}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        {...props}
      />
      <FieldNote hint={hint} error={error} id={noteId} />
    </div>
  );
}

export function Select({
  label,
  hint,
  error,
  optional,
  className,
  id,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & FieldExtras) {
  const inputId = id ?? props.name;
  const noteId = `${inputId}-note`;
  return (
    <div>
      <FieldLabel htmlFor={inputId!} label={label} optional={optional} />
      <select
        id={inputId}
        className={cn("field appearance-none pr-9", error && "border-danger", className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        {...props}
      >
        {children}
      </select>
      <FieldNote hint={hint} error={error} id={noteId} />
    </div>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "error" | "success" | "warning";
  title?: string;
  children: ReactNode;
}) {
  const styles = {
    info: "border-accent/15 bg-accent-soft text-accent-strong",
    error: "border-danger/20 bg-danger-soft text-danger",
    success: "border-success/20 bg-success-soft text-success",
    warning: "border-warn/20 bg-warn-soft text-warn",
  }[tone];

  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-field border px-4 py-3 text-sm", styles)}>
      {title ? <p className="mb-0.5 font-semibold">{title}</p> : null}
      <div className="leading-relaxed [&_a]:underline">{children}</div>
    </div>
  );
}

const statusStyles: Record<TagStatus, string> = {
  active: "border-success/20 bg-success-soft text-success",
  lost: "border-danger/20 bg-danger-soft text-danger",
  inactive: "border-line-strong bg-canvas text-muted",
  revoked: "border-line-strong bg-canvas text-muted",
  unassigned: "border-accent/15 bg-accent-soft text-accent-strong",
  pending_activation: "border-warn/20 bg-warn-soft text-warn",
};

export function StatusBadge({ status, className }: { status: TagStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        statusStyles[status],
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {TAG_STATUS_LABEL[status]}
    </span>
  );
}

export function Stat({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-card border border-line bg-surface px-4 py-4 shadow-card sm:px-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className={cn("mt-2 font-display text-3xl font-semibold tracking-tight", accent ? "text-accent" : "text-ink")}>
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center">
      {icon ? (
        <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-muted">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  body,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  body?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold sm:text-[28px]">{title}</h1>
        {body ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{body}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionCard({
  title,
  description,
  children,
  footer,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("card overflow-hidden", className)}>
      <header className="border-b border-line px-5 py-4 sm:px-6">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p> : null}
      </header>
      <div className="space-y-4 px-5 py-5 sm:px-6">{children}</div>
      {footer ? <div className="border-t border-line bg-canvas/60 px-5 py-3.5 sm:px-6">{footer}</div> : null}
    </section>
  );
}
