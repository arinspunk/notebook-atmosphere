# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Bloques de la página de un dibujo`
- TO: `### Requirement: Drawing page blocks`

- FROM: `### Requirement: La hoja del dibujo crece sin cortes`
- TO: `### Requirement: The drawing's sheet grows without cuts`

## MODIFIED Requirements

### Requirement: Drawing page blocks
The drawing page SHALL expose the `post` block with its elements: `rings` (the notebook's wire rings, decorative and hidden from assistive technology), `media` (the image slot), `image`, `text`, `byline` and `stat`. Each `stat` SHALL carry the `likes` or `shares` modifier.

#### Scenario: Dibujo completo
- **WHEN** a drawing with image, text, likes and neighbours on both sides is shown
- **THEN** there are `.post`, `.post__rings`, `.post__media`, `.post__image`, `.post__text`, `.post__byline`, `.post__stat--likes`, `.pager__link--prev` and `.pager__link--next`, each link with a `.pager__label`, and `.post` does not contain `.pager`

#### Scenario: Primer dibujo
- **WHEN** the newest drawing is shown
- **THEN** there is no `.pager__link--prev`, there is `.pager__link--next`, and there is no `.pager__link--index`

#### Scenario: Rings hidden from assistive technology
- **WHEN** a drawing is shown
- **THEN** `.post__rings` has no text and is hidden from assistive technology

### Requirement: The drawing's sheet grows without cuts
The drawing page SHALL be shown as a notebook sheet with spiral rings on its left edge. The rings SHALL continue with the same step along the whole sheet, whatever its height, without jumps, and without repeating the sheet's shadow or edge in the middle of it.

#### Scenario: Dibujo con texto corto
- **WHEN** a drawing with one line of text is shown
- **THEN** the sheet has rings from top to bottom, with the same step

#### Scenario: Dibujo con texto largo
- **WHEN** a drawing whose text takes 40 lines is shown
- **THEN** the sheet grows taller and the rings go on with the same step down to the end, with no cuts and no shadows in between

#### Scenario: Rings through the holes
- **WHEN** a drawing is shown on a screen 1024 px wide
- **THEN** each ring passes through a hole of the paper and sticks out past its left edge, the page background shows through the holes and slots, and the paper is 468 px wide

#### Scenario: Narrow screen
- **WHEN** a drawing is shown on a screen 360 px wide
- **THEN** the rings and the whole paper are on the screen, and the page has no sideways scroll

### Requirement: What moves during the page turn
During the page turn, the sticky notes SHALL NOT turn with the sheet: the old drawing's notes SHALL fade out as the turn starts, and the new drawing's notes SHALL NOT be shown until the turn ends, when those in view stick on with a bounce.

#### Scenario: Both drawings have replies
- **WHEN** the sheet turns from a drawing with notes to another drawing with notes that was prepared in advance
- **THEN** the old notes are gone before the new sheet is fully shown, the new notes stick on after it, and no note rotates with the sheet

#### Scenario: Arrows in the bottom bar
- **WHEN** the sheet turns on a phone, with the arrows in the bar fixed at the bottom
- **THEN** the bar stays fixed and does not turn or fade as a whole

#### Scenario: Turn from far down the page
- **WHEN** the visitor activates an arrow after scrolling down to the replies of a drawing
- **THEN** during the turn the background drawings are shown once, at the new scroll position, never two copies at different positions

#### Scenario: Rings in front of the turning page
- **WHEN** the sheet turns towards an older drawing
- **THEN** throughout the turn the rings are shown once, at the same place, and the turning page passes behind them

## ADDED Requirements

### Requirement: Pager block
The navigation SHALL be the `pager` block, outside `post`, with one `link` per link, the `prev` and `next` modifiers, and a `label` element for each link's hidden text. The link to the index SHALL NOT be part of the `pager`; it is in the site header.

#### Scenario: Link to the index
- **WHEN** any drawing is shown
- **THEN** the link to the index is in the site header and not inside `.pager`

### Requirement: Loose page with rings through its holes
The sheet SHALL be a loose page whose left edge has punched holes and slots, through which the page background shows. Wire rings SHALL go through the holes and stick out past the paper's left edge.

#### Scenario: Background drawings through the holes
- **WHEN** a drawing is shown over the children's drawings in the page background
- **THEN** those drawings show through the holes and slots, and the wire covers the paper only where it passes over it

### Requirement: The notebook fits the screen
Neither the rings nor the paper SHALL leave the screen or cause sideways scroll.

#### Scenario: Long sheet on a narrow screen
- **WHEN** a drawing whose text takes 40 lines is shown on a screen 360 px wide
- **THEN** from the top of the sheet to its bottom the rings stay on the screen, and the page has no sideways scroll

### Requirement: Header and arrows stay during the page turn
During the page turn, the site header and the arrows SHALL stay in place, without turning or fading as a whole.

#### Scenario: Arrows beside the sheet
- **WHEN** the sheet turns on a wide screen, with the arrows beside the sheet
- **THEN** the site header and the arrows do not turn or fade with the sheet

### Requirement: The page around the sheet changes at once
During the page turn, the page around the sheet, with its background drawings, SHALL change at once, without a cross-fade.

#### Scenario: Turn from the top of the page
- **WHEN** the visitor activates an arrow without having scrolled
- **THEN** the page around the sheet shows its new state from the start of the turn, with no fade between the old and the new one

### Requirement: Rings during the page turn
During the page turn, the rings SHALL NOT turn and SHALL stay in place, in front of the turning page. Towards an older drawing, the old rings SHALL fade out with the old page's back, so that no rings are left hanging below a shorter new page.

#### Scenario: Turn to a shorter drawing
- **WHEN** the sheet turns towards an older drawing whose sheet is much shorter
- **THEN** when the turn ends there are no rings below the new sheet, and the rings over the new sheet never disappear during the turn
