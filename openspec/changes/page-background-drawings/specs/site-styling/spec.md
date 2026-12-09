# Spec Delta

## ADDED Requirements

### Requirement: Children's drawings in the page background
The page background SHALL show the notebook's traced drawings, from a file of the site itself, in a decorative colour token over the background colour. They SHALL scroll with the page and repeat vertically without cuts, as wide as the screen but never narrower than a minimum width from the design tokens. The decorative colour SHALL NOT be used for text or focus.

#### Scenario: Wide screen
- **WHEN** a drawing is shown on a screen 1440 px wide
- **THEN** the drawings fill the background around the sheet, from edge to edge, in the decorative colour

#### Scenario: Narrow screen
- **WHEN** a drawing is shown on a screen 360 px wide
- **THEN** the drawings are shown at the minimum width, cropped at the sides, not shrunk to 360 px, and the page has no horizontal scroll

#### Scenario: Long page
- **WHEN** the index of many drawings is taller than the artwork
- **THEN** the drawings repeat below, with no gap and no cut

#### Scenario: Short page
- **WHEN** a status message is shown on a screen taller than the page content
- **THEN** the drawings cover the background down to the bottom of the screen

#### Scenario: Colour from the tokens
- **WHEN** someone changes the value of the decorative drawings colour token
- **THEN** the drawings change colour without editing the artwork or any other file

### Requirement: The background drawings fail safe
When the browser cannot use the artwork as a mask, the page SHALL show the plain background colour, never a solid block of the drawings colour. Printing SHALL show no drawings.

#### Scenario: Browser without masks
- **WHEN** the page is shown in a browser without CSS masks
- **THEN** the background is the plain background colour and all content is visible

#### Scenario: Printing
- **WHEN** the visitor prints a drawing
- **THEN** the printout has no background drawings

### Requirement: The artwork file holds only shapes
The background artwork SHALL be a vector file with shapes only: no scripts, no event attributes, no links or external references and no embedded images. It SHALL weigh at most 256 KB compressed with gzip.

#### Scenario: Artwork with a script
- **WHEN** the artwork file contains a `<script>` element, an `on…` attribute, an `href` or an `<image>`
- **THEN** the style checks fail

#### Scenario: Artwork too heavy
- **WHEN** the artwork file weighs more than 256 KB compressed with gzip
- **THEN** the style checks fail

### Requirement: No text over the background drawings
Text SHALL NOT be shown directly over the background drawings. Status messages shown on the page SHALL sit on a slip of paper of the surface colour; the index SHALL sit on a sheet of the surface colour. Text keeps a contrast of at least 4.5:1 with what is directly behind it.

#### Scenario: Loading message
- **WHEN** the site shows "A carregar…" on the page
- **THEN** the message sits on a slip of the surface colour, with no drawing line behind its text

#### Scenario: Not found
- **WHEN** a drawing that does not exist is opened
- **THEN** the "not found" message and its link to the index sit on the same slip

#### Scenario: Error inside the sheet
- **WHEN** a drawing fails to load and its error message is shown inside the sheet
- **THEN** the message is shown on the sheet, without a slip of its own

#### Scenario: Index
- **WHEN** the index is shown
- **THEN** its title and every card sit on a sheet of the surface colour

## MODIFIED Requirements

### Requirement: Site header
Every page SHALL start with a header, the `site-header` block, which scrolls with the page. At its start it SHALL have the `logo` element, which until there is a logo is the notebook's name from the dictionary ("caderno" in Galician) and links to the home. At its end it SHALL have the `index` element, the link to the index, which on the index page SHALL be marked as the current page. The header SHALL have a strip of the page background colour behind it, across the whole width of the screen, so its text never sits over the background drawings.

#### Scenario: Header on a drawing
- **WHEN** a drawing is shown
- **THEN** above it there is a `header.site-header` with `.site-header__logo` reading "caderno" and linking to the home, and `.site-header__index` reading "Todos os desenhos" and linking to the index

#### Scenario: Header on the index
- **WHEN** the index is shown
- **THEN** `.site-header__index` is marked as the current page (`aria-current="page"`)

#### Scenario: Header on a status message
- **WHEN** the site shows a loading, error, empty or "not found" message
- **THEN** the header is shown above it

#### Scenario: Header over the drawings
- **WHEN** the visitor scrolls down a drawing on a screen 1920 px wide
- **THEN** the header stays at the top on a strip of the background colour from the left edge of the screen to the right one, and no drawing line shows behind its text

### Requirement: What moves during the page turn
During the page turn, the sticky notes SHALL NOT turn with the sheet: the old drawing's notes SHALL fade out as the turn starts, and the new drawing's notes SHALL NOT be shown until the turn ends, when those in view stick on with a bounce. The site header and the arrows SHALL stay in place, without turning or fading as a whole. The page around the sheet, with its background drawings, SHALL change at once, without a cross-fade.

#### Scenario: Both drawings have replies
- **WHEN** the sheet turns from a drawing with notes to another drawing with notes that was prepared in advance
- **THEN** the old notes are gone before the new sheet is fully shown, the new notes stick on after it, and no note rotates with the sheet

#### Scenario: Arrows in the bottom bar
- **WHEN** the sheet turns on a phone, with the arrows in the bar fixed at the bottom
- **THEN** the bar stays fixed and does not turn or fade as a whole

#### Scenario: Turn from far down the page
- **WHEN** the visitor activates an arrow after scrolling down to the replies of a drawing
- **THEN** during the turn the background drawings are shown once, at the new scroll position, never two copies at different positions
