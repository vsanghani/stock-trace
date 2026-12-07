import { fill, STRINGS } from "@/lib/following/copy"

export function errorMessage(code: string | undefined): string | undefined {
    switch (code) {
        case "unchecked":
            return STRINGS.checkboxHint
        case "denied":
            return STRINGS.inviteDenied
        case "cap":
            return STRINGS.capReached
        case "unverified":
            return STRINGS.emailUnverified
        case "email":
            return STRINGS.emailInUse
        case "cancelled":
            return STRINGS.signInCancelled
        case "failed":
            return STRINGS.signInFailed
        case "expired":
            return STRINGS.signInExpired
        case "unconfigured":
            return STRINGS.snaptradeNotConfigured
        case "storage":
            return STRINGS.storageMissing
        case "name":
            return STRINGS.chooseNameInvalid
        case "disconnect":
            return STRINGS.brokerFailed
        default:
            return undefined
    }
}

export function profileNotice(code: string | undefined, name: string): string | undefined {
    if (code === "following") return fill(STRINGS.followingState, { name })
    if (code === "unfollowed") return fill(STRINGS.unfollowedState, { name })
    if (code === "self") return STRINGS.cannotFollowSelf
    return undefined
}
