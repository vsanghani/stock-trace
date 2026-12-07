import { Fragment } from "react"

import { fill, STRINGS } from "@/lib/following/copy"

function linkedCopy(text: string) {
    const parts = text.split(/(https:\/\/[^\s)]+)/g)
    return parts.map((part, index) =>
        part.startsWith("https://") ? (
            <a key={index} href={part} className="underline underline-offset-4" rel="noopener noreferrer">
                {part}
            </a>
        ) : (
            <Fragment key={index}>{part}</Fragment>
        )
    )
}

export function ConsentForm({
    action,
    body,
    checkboxLabel,
    version,
    error,
    email,
}: {
    action: (formData: FormData) => void | Promise<void>
    body: string
    checkboxLabel: string
    version: string
    error?: string
    email?: string
}) {
    return (
        <form action={action} className="mt-6 space-y-4 rounded-xl border border-border p-4">
            <p className="text-sm leading-relaxed">{linkedCopy(body)}</p>
            <p className="text-xs text-muted-foreground">{fill(STRINGS.termsVersion, { version })}</p>
            {error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : null}
            <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" name="accept" value="yes" className="mt-1" />
                <span>{checkboxLabel}</span>
            </label>
            {email ? <input type="hidden" name="email" value={email} /> : null}
            <button
                type="submit"
                className="inline-flex items-center justify-center rounded-lg bg-foreground px-3 py-2 text-sm font-medium text-background"
            >
                {STRINGS.agreeAndContinue}
            </button>
        </form>
    )
}
