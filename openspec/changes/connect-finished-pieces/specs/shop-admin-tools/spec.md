# Spec Delta

## Purpose
Admin tools around products and moving through the admin: the wholesale line sheet, changing the kind of many products, and keyboard shortcuts.

## ADDED Requirements

### Requirement: Print a line sheet
The Products page SHALL offer "Print line sheet" in its More menu (the products in view) and in the selected-products
menu (the selected products). A product without both a retail and a wholesale price SHALL be left out, and the
owner SHALL be told how many were left out.

#### Scenario: Some products lack a wholesale price
- **WHEN** 10 products are in view and 3 have no wholesale price
- **THEN** the printed sheet lists 7, and a message says 3 were left out because they need both prices

### Requirement: Change kind in bulk
The selected-products menu SHALL offer "Change kind". It SHALL preview every change before saving, and SHALL apply the
same rule as the product editor: a product moved off a book kind loses its book format, and a product moved to Book gets
"Paperback" when it had no format.

#### Scenario: Book to shirt
- **WHEN** two paperbacks are changed to Clothing
- **THEN** both save as Clothing with no format, and the editor shows the same values on opening either

#### Scenario: Already that kind
- **WHEN** a selected product is already the chosen kind
- **THEN** the preview lists it as already that kind and it is not saved

### Requirement: Keyboard shortcuts
The admin SHALL go to a page on `g` then a letter, and SHALL show a shortcut list on `?`. Shortcuts SHALL do nothing
while typing in a field, while a dialog is open, and in the product editor or Studio. Cmd/Ctrl+K SHALL keep opening
search as today.

#### Scenario: Typing in a field
- **WHEN** the owner types "g" then "o" in a product title
- **THEN** the letters go into the field and the page does not change

#### Scenario: Page this shop doesn't have
- **WHEN** a product shop presses the chord for Bookings
- **THEN** nothing happens
