# Following — user-facing text

Legal review list of every sentence the Following preview can show.
Placeholders stand in for facts: `{name}`, `{symbol}`, `{weight}`, `{asAt}`, `{date}`, `{version}`, `{floor}`, `{broker}`.
Sample people used only when `SNAPTRADE_MOCK=1` and their email is on the allowlist: Avery Chen, Jordan Hale, Sam Okonkwo. Sample brokerage name: Example Broker.
Profiles have no biography field and no commentary field.

## Name and navigation

### `featureName`

Following

### `navLabel`

Following

## Disclaimer

### `disclaimerLabel`

Important information

### `disclaimer`

TODO(legal review): This is general information only, not personal advice. Past performance is not indicative of future results. Following does not place trades or hold funds.

### `legalEntity`

TODO(legal review): [Legal entity name]

## Overview

### `overviewTitle`

Following

### `overviewIntro`

Following shows broker-sourced holdings for people who have agreed to share them with followers.

### `overviewDetail`

Weights are percentage weights only. Quantities are broker-sourced. Prices used for weights are Plutox prices. Figures are shown with an as at time, and only once a snapshot is at least 24 hours old.

### `overviewNoTrades`

Following does not place trades or hold funds.

### `overviewInvite`

Access is limited to invited testers. There is no public sign-up.

### `signedInAs`

Signed in as {name}

### `directoryLink`

Directory

### `alertsLink`

Alerts

### `signInLink`

Sign in

### `signOut`

Sign out

### `backToDirectory`

Back to directory

## Directory

### `directoryTitle`

Directory

### `directoryIntro`

People who agreed to show broker-sourced holdings to followers. Listed A to Z by name.

### `directoryEmpty`

No one has agreed to show holdings yet.

### `joined`

Joined {date}

## Profile

### `profileMissing`

That person is not in the directory.

## Holdings and weights

### `holdingsTitle`

Holdings

### `holdingsHidden`

Holdings are shown to followers.

### `holdingsEmpty`

No included holdings in the latest published snapshot.

### `noSnapshot`

No published snapshot yet.

### `asAt`

As at {asAt}

### `delayNote`

Shown only once the snapshot is at least 24 hours old.

### `sourceNote`

Quantities are broker-sourced. Weights use Plutox prices.

### `symbolHeading`

Symbol

### `weightHeading`

Weight

## Position changes

### `changesTitle`

Position changes

### `changesEmpty`

No position changes in the published snapshots.

### `method`

Weights use broker-sourced quantities multiplied by Plutox prices for listed equities and ETFs. The percentage is that amount divided by the total for included holdings in the same snapshot. Dollar amounts are not shown. A position is left out when it is not an equity or ETF, when Plutox has no price, when its currency is not USD, or when its average daily dollar volume is below the floor. A split that changes quantity and price together is not shown as a new or closed position. Figures appear only once the snapshot is at least 24 hours old.

### `floor`

Inclusion floor: average daily dollar volume of at least {floor} USD.

### `agreedFact`

This person agreed to show broker-sourced holdings to followers.

### `follow`

Follow

### `unfollow`

Unfollow

### `followingState`

You follow {name}.

### `unfollowedState`

You unfollowed {name}.

### `cannotFollowSelf`

You cannot follow yourself.

## Alerts

### `alertsTitle`

Alerts

### `alertsIntro`

Facts from daily snapshots. This page loads them when you open it. Nothing is pushed or emailed.

### `alertsEmpty`

No alerts yet.

### `alertOpen`

{name} opened a position in {symbol}, {weight} weight, as at {asAt}.

### `alertClose`

{name} closed a position in {symbol}, {weight} weight, as at {asAt}.

## Sign-in

### `signInTitle`

Sign in

### `signInIntro`

Following is limited to invited testers. There is no public sign-up.

### `signInNone`

No invited testers are configured.

### `continueAs`

Continue as {name}

### `agreeAndContinue`

Agree and continue

### `checkboxHint`

Tick the checkbox, then choose Agree and continue.

## Brokerage consent

### `snaptradeConsentTitle`

Brokerage access

### `snaptradeConsentBody`

TODO(legal review): Brokerage access is read-only. Following receives broker-sourced position quantities. Prices used for weights come from Plutox, not from the brokerage. Following does not place trades or hold funds.

### `snaptradeCheckbox`

I agree to the brokerage access terms above.

## Tester consent

### `testerConsentTitle`

Tester consent

### `testerConsentBody`

TODO(legal review): These tester terms apply to invited access to Following. The pages show general information only, not personal advice. Past performance is not indicative of future results. TODO(legal review): [Legal entity name] does not place trades or hold funds.

### `testerCheckbox`

I agree to the tester terms above.

## Consent to show holdings

### `leaderConsentTitle`

Show holdings

### `leaderConsentBody`

TODO(legal review): I agree that people who follow me may see my broker-sourced holdings as percentage weights, and dated position changes, after each snapshot is at least 24 hours old. No commentary is added.

### `leaderCheckbox`

I agree to show my broker-sourced holdings to people who follow me.

### `termsVersion`

Terms version {version}

### `youAgreed`

You agreed to show holdings to followers (version {version}).

### `agreeToShow`

Agree to show holdings to followers

## Brokerage link

### `linkBrokerage`

Link a brokerage

### `linkHelp`

The link is read-only. Following does not place trades.

### `brokerLinked`

Brokerage linked: {broker}.

### `brokerMissing`

No brokerage is linked.

### `brokerAttention`

The brokerage link needs attention.

### `brokerSaved`

The brokerage is linked. Holdings are shown after a daily snapshot is 24 hours old, and only if you have agreed to show them.

### `brokerCancelled`

The brokerage link was not completed.

### `brokerFailed`

The brokerage link did not complete.

### `needBrokerTerms`

Link a brokerage after you agree to the brokerage terms.

## Access messages

### `inviteDenied`

This preview is limited to invited testers.

### `capReached`

This preview is limited to 5 testers.

### `emailUnverified`

The SnapTrade email is not confirmed, so sign-in stopped.

### `emailInUse`

That email is already linked to a different sign-in.

### `signInCancelled`

SnapTrade sign-in was cancelled.

### `signInFailed`

SnapTrade sign-in did not complete.

### `signInExpired`

Sign-in expired. Start again.

### `snaptradeNotConfigured`

SnapTrade sign-in is not configured on this server.

## Storage messages

### `storageMissing`

Following storage is not configured.

### `storageTemporary`

This server is running with temporary storage. It resets when the process stops.

### `tablesMissing`

Following tables are not in the database yet.
