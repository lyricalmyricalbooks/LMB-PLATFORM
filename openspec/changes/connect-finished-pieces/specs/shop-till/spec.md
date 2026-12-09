# Spec Delta

## Purpose
How the shop admin's in-person till takes payment (tips and split payment) and checks the cash drawer at the end of a day.

## ADDED Requirements

### Requirement: Tip at payment
The Take payment sheet SHALL offer No tip, 10%, 15%, 20% and Other for a cart in one currency. The chosen tip SHALL be added
to the amount charged and to the cash maths. The tip SHALL NOT be recorded as income on any product.

#### Scenario: Percentage tip on a cash sale
- **WHEN** a $20.00 cart is paid in cash with a 15% tip and $30 given
- **THEN** the charge shows $23.00 and the change due shows $7.00

#### Scenario: Two-currency cart
- **WHEN** the cart holds items in two currencies
- **THEN** no tip choice and no split choice are shown

#### Scenario: Tips stay off product income
- **WHEN** a sale with a tip is stored
- **THEN** each product's sale row carries only its line price, and End of day shows the tip total on its own line

### Requirement: Split payment
The sheet SHALL allow paying one total with up to four rows of Cash, Card or Stripe QR. It SHALL refuse to charge until
the rows cover the total. Only cash may exceed the total, and the excess is shown as change.

#### Scenario: Split short
- **WHEN** a $40.00 total has rows Card $25.00 and Cash $10.00
- **THEN** "Still to pay $5.00" shows and Charge does nothing

#### Scenario: Card over total
- **WHEN** a non-cash row is more than the total
- **THEN** the sheet says the card amount is more than the total, and Charge does nothing

### Requirement: Cash drawer count
The owner SHALL be able to set a starting cash float for today on this device. Once a float is set, End of day SHALL
offer a counted-cash field and show expected, counted, and balanced, over or short. Expected cash SHALL include only
cash taken in the shop currency since the float was set, and SHALL NOT include sales from another day.

#### Scenario: Balanced drawer
- **WHEN** the float is $50.00, cash sales total $35.00 and the owner counts $85.00
- **THEN** End of day shows "Balanced"

#### Scenario: Short drawer
- **WHEN** the owner counts $80.00 in the same day
- **THEN** End of day shows "$5.00 short"

#### Scenario: New day
- **WHEN** the till opens on a later day
- **THEN** yesterday's float and tips are not shown
