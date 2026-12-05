/** Permanent moves from the previous section URLs. `permanent` is a 308. */
export const PLAYBOOK_REDIRECTS = [
    { source: "/tutorials", destination: "/playbook", permanent: true },
    { source: "/tutorials/:slug", destination: "/playbook/:slug", permanent: true },
] as const

/** Pathname only. Query strings stay on the request URL. */
export function playbookRedirectPath(pathname: string): string | null {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
    if (path === "/tutorials") return "/playbook"
    const match = /^\/tutorials\/([^/]+)$/.exec(path)
    if (!match) return null
    return `/playbook/${match[1]}`
}
