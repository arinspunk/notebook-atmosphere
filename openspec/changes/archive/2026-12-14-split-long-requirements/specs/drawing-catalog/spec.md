# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Navegación al dibujo anterior y siguiente`
- TO: `### Requirement: Previous and next drawing links`

## MODIFIED Requirements

### Requirement: Previous and next drawing links
The drawing page SHALL offer a link to the immediately older drawing and a link to the immediately newer drawing, in the catalogue's order, following the order of a book: since the newest drawing comes first, moving forward goes to older drawings. A link without a destination SHALL NOT be shown.

#### Scenario: Dibujo intermedio
- **WHEN** a drawing that is neither the newest nor the oldest is shown
- **THEN** there is a "previous" link at the left to the newer drawing and a "next" link at the right to the older drawing

#### Scenario: Dibujo más reciente
- **WHEN** the newest drawing is shown
- **THEN** there is only the "next" link, at the right, to the older drawing

#### Scenario: Dibujo más antiguo
- **WHEN** the oldest drawing is shown
- **THEN** there is only the "previous" link, at the left, to the newer drawing

#### Scenario: Names of the links
- **WHEN** a screen reader reads the links of an intermediate drawing
- **THEN** the link to the older drawing is named "Seguinte" and the link to the newer one "Anterior"

## ADDED Requirements

### Requirement: Next at the right, previous at the left
The link to the older drawing SHALL be the "next" one, shown at the right, and the link to the newer drawing SHALL be the "previous" one, shown at the left.

#### Scenario: Arrows in the bottom bar
- **WHEN** an intermediate drawing is shown on a phone, with the arrows in the bar at the bottom
- **THEN** the "previous" link is at the left end of the bar and the "next" link at the right end

### Requirement: Names of the pager links from the dictionary
The accessible names of the "next" and "previous" links SHALL come from the dictionary: "Seguinte" and "Anterior" in Galician.

#### Scenario: Words changed in the dictionary
- **WHEN** the dictionary's words for "next" and "previous" change
- **THEN** the links' accessible names change with them, without editing the page's code
