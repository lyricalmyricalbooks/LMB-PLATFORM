# Spec Delta

## Purpose
How the join page helps a new owner finish signing up: inside app browsers, after a reload, and when moving into the new shop.

## ADDED Requirements

### Requirement: In-app browser note
When the join page is opened inside Instagram, Facebook, LinkedIn or TikTok, it SHALL go straight to the emailed code
instead of a Google pop-up, with a note about opening the page in a browser.

#### Scenario: Instagram
- **WHEN** the page is opened from an Instagram link
- **THEN** no pop-up opens and the code sign-in shows with the note

### Requirement: Start form remembered
The start form's answers SHALL survive a reload on the same device, and SHALL be cleared once the sign-up is sent.
Codes and sign-in tokens SHALL NOT be stored.

#### Scenario: Reload halfway
- **WHEN** the owner fills two answers and reloads
- **THEN** both answers are filled in again

### Requirement: Move-in retry
Moving the owner into their new shop SHALL try the sign-in hand-over twice before falling back to the plain address.

#### Scenario: First try fails
- **WHEN** the first hand-over fails and the second works
- **THEN** the owner lands signed in
