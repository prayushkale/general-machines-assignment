# Spec 003: Muted by default

> Feature Request, 2026-12-07. Replaces spec 002 § S14 AC3 ("on by default"). Everything else in S14 (narration) and S15 AC2 (sound effects) stays as written.

## Why

A visitor who opens the link in an office, a meeting or a quiet room should not hear speech or sounds they did not ask for. Sound becomes something you choose to turn on, and the app remembers that choice.

## Who it is for

Everyone who opens the app without a saved sound choice: first-time visitors, and returning visitors who never pressed Mute.

## Requirement

### S17: Narration and sound effects start muted · High

- **AC1:** With no saved sound choice, the app opens muted. The Mute button shows as pressed, nothing is spoken, and no sound effects play, even after the first click or key press.
- **AC2:** Captions still appear while muted, the same as today's muted behaviour.
- **AC3:** Unmuting is remembered. After the visitor unmutes and reloads, the app opens unmuted, and narration and sound effects play after the first click or key press. Muting again is remembered the same way.
- **AC4:** A choice saved before this change is kept: "on" opens unmuted and "muted" opens muted.
- **AC5:** If the browser blocks saved data, every visit opens muted. Unmuting still works for the rest of that visit.
- **AC6:** There is still one Mute button for both narration and sound effects. No new controls, no hint banner, and no layout change: only the button's starting state differs.

## Out of scope

- Separate toggles for narration and sound effects.
- A "turn on sound" nudge or onboarding hint.
- Resetting visitors who already chose sound on.

## How we will know it works

- Unit tests: a narrator with no saved choice starts muted. One with saved "on" starts unmuted. One with saved "muted" starts muted. One whose storage is blocked starts muted, and unmuting it still speaks.
- E2E (end-to-end browser tests): a fresh load shows Mute pressed, and the example plot speaks nothing while captions appear. After an unmute and a reload, it opens unmuted and speaks. The 375 px top-bar test still covers both the muted and unmuted states.
- Screenshots at 1440 px and 375 px of the first load (Mute pressed).
