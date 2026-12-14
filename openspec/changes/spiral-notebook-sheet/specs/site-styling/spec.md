# Spec Delta

## MODIFIED Requirements

### Requirement: Bloques de la página de un dibujo
The drawing page SHALL expose the `post` block with its elements: `rings` (the notebook's wire rings, decorative and hidden from assistive technology), `media` (the image slot), `image`, `text`, `byline` and `stat`. Each `stat` SHALL carry the `likes` or `shares` modifier. The navigation SHALL be the `pager` block, outside `post`, with one `link` per link, the `prev` and `next` modifiers, and a `label` element for each link's hidden text. The link to the index SHALL NOT be part of the `pager`; it is in the site header.

#### Scenario: Dibujo completo
- **WHEN** a drawing with image, text, likes and neighbours on both sides is shown
- **THEN** there are `.post`, `.post__rings`, `.post__media`, `.post__image`, `.post__text`, `.post__byline`, `.post__stat--likes`, `.pager__link--prev` and `.pager__link--next`, each link with a `.pager__label`, and `.post` does not contain `.pager`

#### Scenario: Primer dibujo
- **WHEN** the newest drawing is shown
- **THEN** there is no `.pager__link--prev`, there is `.pager__link--next`, and there is no `.pager__link--index`

#### Scenario: Rings hidden from assistive technology
- **WHEN** a drawing is shown
- **THEN** `.post__rings` has no text and is hidden from assistive technology

### Requirement: La hoja del dibujo crece sin cortes
La página de un dibujo SHALL mostrarse como una hoja de cuaderno con anillas de espiral en el borde izquierdo. Las anillas SHALL continuar con el mismo paso a lo largo de toda la hoja, sea cual sea su altura, sin saltos, sin repetir la sombra ni el borde de la hoja en mitad de ella. The sheet SHALL be a loose page whose left edge has punched holes and slots, through which the page background shows; wire rings SHALL go through the holes and stick out past the paper's left edge. Neither the rings nor the paper SHALL leave the screen or cause sideways scroll.

#### Scenario: Dibujo con texto corto
- **WHEN** se muestra un dibujo con una línea de texto
- **THEN** la hoja tiene anillas de arriba abajo, con el mismo paso

#### Scenario: Dibujo con texto largo
- **WHEN** se muestra un dibujo cuyo texto ocupa 40 líneas
- **THEN** la hoja crece a lo alto y las anillas siguen con el mismo paso hasta el final, sin cortes ni sombras intermedias

#### Scenario: Rings through the holes
- **WHEN** a drawing is shown on a screen 1024 px wide
- **THEN** each ring passes through a hole of the paper and sticks out past its left edge, the page background shows through the holes and slots, and the paper is 468 px wide

#### Scenario: Narrow screen
- **WHEN** a drawing is shown on a screen 360 px wide
- **THEN** the rings and the whole paper are on the screen, and the page has no sideways scroll

### Requirement: Page turn between drawings
Going from one drawing to another SHALL turn the loose page around the wire of its rings, with a duration from the design tokens; the rings SHALL NOT turn. Towards an older drawing, the current page SHALL turn away over the wire and uncover the new one beneath it. Towards a newer drawing, the new page SHALL turn back over the wire and land on top of the current one. The direction SHALL follow the order of the two drawings in the catalogue, however the visitor got there.

#### Scenario: To the older drawing
- **WHEN** the visitor activates the "Seguinte" arrow and the system does not ask for reduced motion
- **THEN** the current page turns away around the wire and the older drawing's page is uncovered beneath it, while the rings stay where they are

#### Scenario: To the newer drawing
- **WHEN** the visitor activates the "Anterior" arrow and the system does not ask for reduced motion
- **THEN** the newer drawing's page turns back over the wire and lands on top of the current one, while the rings stay where they are

#### Scenario: Browser back action
- **WHEN** the visitor went from a drawing to an older one with "Seguinte" and then uses the browser's back action
- **THEN** the page turns as with "Anterior": the newer drawing's page comes back on top

#### Scenario: Several drawings apart
- **WHEN** the visitor opens a link to the newest drawing (the home) from a drawing five places older
- **THEN** the page turns as towards a newer drawing

### Requirement: What moves during the page turn
During the page turn, the sticky notes SHALL NOT turn with the sheet: the old drawing's notes SHALL fade out as the turn starts, and the new drawing's notes SHALL NOT be shown until the turn ends, when those in view stick on with a bounce. The site header and the arrows SHALL stay in place, without turning or fading as a whole. The page around the sheet, with its background drawings, SHALL change at once, without a cross-fade. The rings SHALL stay in place, without turning or fading, in front of the turning page.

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
