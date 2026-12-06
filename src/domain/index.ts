// Public API of the pure domain core (contracts/domain-api.md).
// PURE: no DOM, no I/O, no clock, no randomness. ESLint enforces this (ADR-003).
// Story 1+ adds evaluate(), rules and geometry here.

/** Bumped when the public domain API changes shape. */
export const DOMAIN_API_VERSION = 1;
