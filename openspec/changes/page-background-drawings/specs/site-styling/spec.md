# Spec Delta

## ADDED Requirements

### Requirement: Children's drawings in the page background
The page background SHALL show the notebook's scanned drawings, from a file of the site itself, in a decorative colour token over the background colour. They SHALL scroll with the page and repeat vertically without cuts, as wide as the screen but never narrower than a minimum width from the design tokens. The decorative colour SHALL NOT be used for text or focus.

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

### Requirement: The artwork is a light image of the site's own
The background artwork SHALL be a WebP image served by the site itself, with the drawings in its transparency, so the fine pencil lines and greys of the children's strokes are kept. It SHALL be at most 1920 px wide and weigh at most 450 KB.

#### Scenario: Artwork without transparency
- **WHEN** the artwork file is not a WebP image with an alpha channel
- **THEN** the style checks fail

#### Scenario: Artwork too heavy
- **WHEN** the artwork file weighs more than 450 KB
- **THEN** the style checks fail

### Requirement: Paper behind the text on the page
Status messages shown on the page SHALL sit on a slip of paper of the surface colour, and the index on a sheet of the surface colour, so their text is not read over the background drawings. The site header MAY sit over the drawings: its text SHALL keep a contrast of at least 4.5:1 with both the background colour and the drawings' colour.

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

#### Scenario: Header over the drawings
- **WHEN** someone changes the drawings' colour token to a value on which the header's ink has less than 4.5:1
- **THEN** the style checks fail

## MODIFIED Requirements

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
