# Spec Delta

## Purpose
What a shop publishes for search engines and AI assistants, the Search page's checks, and the Analytics lines about AI visits and missing pages.

## ADDED Requirements

### Requirement: AI visits line
Analytics SHALL show "From AI tools: N visits · M orders" under the sources list when visits from ChatGPT, Perplexity,
Claude, Gemini or Copilot were counted in the range. It SHALL add no new data writes per visit.

#### Scenario: No AI visits
- **WHEN** no AI source was counted in the range
- **THEN** no AI line shows

#### Scenario: Gemini
- **WHEN** a shopper arrives from gemini.google.com
- **THEN** the visit is counted as Gemini, not Google

### Requirement: Pages people couldn't find
When the shop's Google Analytics is connected and reports missing pages, Analytics SHALL list the five most-hit missing
paths with how often each was hit and where visitors came from.

#### Scenario: Not connected
- **WHEN** Google Analytics is not connected
- **THEN** the card does not show

### Requirement: Search page checks
Marketing › Search SHALL flag a shop whose name, address or phone differ between its settings and what search
engines are shown. It SHALL note published pages not updated in 90 days as a tip, not a fix.

#### Scenario: Old page
- **WHEN** a published page was last updated 120 days ago
- **THEN** it shows "Not updated in 90 days" as a tip, and the fix count does not change

### Requirement: Discovery files
When the AI crawler switch is on, the published site SHALL serve `/agent-commerce.json` describing the shop and its
listed products. When the switch is off, that address SHALL answer not found. A shop with a street address that sells
products SHALL serve `/local-inventory.xml`.

#### Scenario: Switch off
- **WHEN** the owner turns the AI crawler switch off and the site republishes
- **THEN** `/agent-commerce.json` and `/llms.txt` both answer not found

### Requirement: Search engines told about changes
After a refresh publishes changed pages, the platform SHALL tell IndexNow search engines about the changed addresses
once. A failed ping SHALL NOT fail the refresh.

#### Scenario: Nothing changed
- **WHEN** a refresh publishes no page with a newer change date
- **THEN** no ping is sent

#### Scenario: First refresh
- **WHEN** a shop's first refresh with this feature runs
- **THEN** no ping is sent and the time is recorded, so the next refresh sends only later changes
