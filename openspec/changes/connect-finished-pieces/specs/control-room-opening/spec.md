# Spec Delta

## Purpose
The control room's tools for shops that are being made: the opening doctor and opening rescue.

## ADDED Requirements

### Requirement: Opening doctor reads real settings
The opening doctor SHALL check the platform's real sender email setting and SHALL report expired shop-making locks and
the jobs nudge's last result. It SHALL NOT report those two as fine when it has not checked them.

#### Scenario: Default sender
- **WHEN** the sender email is the platform default
- **THEN** the email check passes

### Requirement: Resend welcome works
"Resend welcome" SHALL send the shop's owner welcome email, with a working link to the shop admin, once per press.

#### Scenario: Ready shop
- **WHEN** Julian presses Resend welcome on a ready shop
- **THEN** one owner welcome email goes to the owner and the action is logged

#### Scenario: Shop not ready
- **WHEN** the shop is not ready
- **THEN** the button reports that the shop isn't ready and nothing is sent
