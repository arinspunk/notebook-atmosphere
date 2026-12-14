# site-styling Specification

## Purpose

Define el contrato de estilos del sitio: qué clases expone el HTML para dar estilo a cada parte, con qué convención se nombran y cómo se cargan los estilos. Cualquiera que haga un fork puede cambiar el aspecto sin tocar la lógica.

## Requirements

### Requirement: Clases BEM en inglés
Toda clase que el sitio ponga en su HTML SHALL seguir la convención BEM (`bloque`, `bloque__elemento`, `bloque--modificador`, `bloque__elemento--modificador`), en inglés, en minúsculas y con guiones entre palabras. Los textos visibles de la interfaz NO SHALL verse afectados por esta convención.

#### Scenario: Ninguna clase fuera de la convención
- **WHEN** se muestra cualquier página del sitio (un dibujo, el índice o un mensaje de estado)
- **THEN** todas las clases del HTML cumplen el patrón BEM en inglés y ninguna es una de las anteriores en galego (`debuxo`, `tarxeta`, `resposta`, `indice`…)

#### Scenario: Los textos siguen en galego
- **WHEN** se muestra un dibujo con "Fiz feliz a 3 amigas"
- **THEN** el texto visible es el mismo que antes del cambio de clases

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

### Requirement: Bloques de las respuestas
The replies SHALL be grouped in the `replies` block. Each card SHALL be a `replies__thread`, each reply a `reply` block with its `text` and `footer` elements, in that order, and the second-level replies SHALL go inside `replies__followups` with the `reply--followup` modifier.

#### Scenario: Tarjeta con seguimiento
- **WHEN** a visible reply has a visible reply from the notebook
- **THEN** the `.replies__thread` contains a `.reply` and a `.replies__followups` with a `.reply.reply--followup`

#### Scenario: Sin respuestas visibles
- **WHEN** a drawing has no visible replies
- **THEN** there is no `.replies`

#### Scenario: Byline after the text
- **WHEN** a reply with text is shown
- **THEN** its last child is a `footer.reply__footer`, after `.reply__text`, and it has no `header`

### Requirement: Bloques del índice
El índice SHALL ser el bloque `post-list`, con sus elementos `title`, `items` e `item`. Cada dibujo del índice SHALL ser un bloque `post-card`, con sus elementos `thumb` (hueco de la miniatura) y `byline`.

#### Scenario: Índice con dos dibujos
- **WHEN** se muestra el índice con dos dibujos
- **THEN** hay dos `.post-list__item`, cada uno con un `.post-card` que contiene `.post-card__thumb` y `.post-card__byline`

### Requirement: Bloque compartido de autoría
The name and the date SHALL form a `byline` block, with its `name` and `date` elements, wherever they appear together: in the drawing, in each reply and in each index card. Each use SHALL also carry the element class of the block that contains it (BEM mix), and MAY carry `byline` modifiers.

#### Scenario: Byline del dibujo
- **WHEN** a drawing by Naia is shown
- **THEN** an element with the classes `post__byline` and `byline` contains `.byline__name` with "Naia" and a `time.byline__date`

#### Scenario: Byline de una respuesta
- **WHEN** a reply is shown
- **THEN** its footer has the classes `reply__footer`, `byline` and `byline--note`, and contains `.byline__name` and `.byline__date`

### Requirement: Bloque de mensajes de estado
Los mensajes de estado SHALL ser el bloque `status` con un modificador según el caso: `loading`, `error`, `empty` o `not-found`.

#### Scenario: Dibujo inexistente
- **WHEN** se abre `#/d/<rkey>` con un rkey que no está en el catálogo
- **THEN** se muestra un `.status.status--not-found` con su texto en galego

#### Scenario: Error del hilo
- **WHEN** falla la carga de un dibujo del AppView
- **THEN** se muestra un `.status.status--error`

### Requirement: Image viewer blocks
The drawing's image SHALL be wrapped in a `post__zoom` element that is the control that opens the viewer and has no visible button styling. The viewer SHALL be the `viewer` block, with its `image` and `close` elements. Its backdrop and colours SHALL come from the design tokens.

#### Scenario: Drawing with image
- **WHEN** a drawing with an image is shown
- **THEN** `.post__media` contains a `.post__zoom` that contains `.post__image`

#### Scenario: Open viewer
- **WHEN** the viewer is open
- **THEN** there is a `.viewer` with a `.viewer__image` and a `.viewer__close`, and all classes follow the BEM convention

### Requirement: Viewer opening transition
Opening the viewer SHALL fade it in briefly, with a duration from the design tokens. When the visitor's system asks for reduced motion, it SHALL open without a transition. Closing SHALL be instant.

#### Scenario: Open with motion
- **WHEN** the visitor opens the viewer and the system does not ask for reduced motion
- **THEN** the viewer and its backdrop fade in and the image grows slightly to its size

#### Scenario: Reduced motion
- **WHEN** the visitor opens the viewer and the system asks for reduced motion (`prefers-reduced-motion: reduce`)
- **THEN** the viewer appears at once, without a transition

### Requirement: Estilos solo desde hojas del propio sitio
Styles SHALL load only from stylesheets served by the site itself. The published `index.html` SHALL NOT contain `<style>` elements or `style` attributes. Proportions the code sets through CSSOM (index thumbnails, the drawing's image slot) are not inline styles of the HTML; the code SHALL NOT use `setAttribute("style", …)`. The slot's default square SHALL come from the stylesheet.

#### Scenario: HTML publicado
- **WHEN** the publishable site is generated
- **THEN** its `index.html` has no `<style>` and no `style` attributes, and links a stylesheet of the site itself

#### Scenario: Proporción reservada sin atributo en el HTML
- **WHEN** a drawing with an image is shown on the published site, with a CSP that does not allow inline styles
- **THEN** its slot has the drawing's proportion, set through CSSOM, and the console shows no CSP violation

### Requirement: Tokens de diseño centralizados
Los colores, tipografías, tamaños, espacios y radios SHALL definirse una sola vez como propiedades personalizadas de CSS en un único fichero de tokens. Los estilos de los componentes SHALL usar esos tokens y no valores literales de color (hexadecimales, funciones de color ni nombres de color). Los tokens de color SHALL tener nombres por función (fondo, texto, acento…) y no por tono.

#### Scenario: Color con nombre en un componente
- **WHEN** un componente usa `color: white`
- **THEN** la comprobación de estilos falla

#### Scenario: Cambio de color de acento en un fork
- **WHEN** alguien cambia el valor del token de color de acento
- **THEN** cambian todos los sitios que usan el acento sin editar ningún otro fichero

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

### Requirement: Fuentes propias ligeras
Las fuentes de la interfaz SHALL servirse desde el propio sitio, en un formato comprimido para web y con un peso máximo de 100 KB por fichero, y SHALL cubrir los caracteres de galego, castellano y portugués. Mientras se cargan, el texto SHALL verse con una fuente del sistema.

#### Scenario: Caracteres de los textos
- **WHEN** un texto lleva "ñ", "ç", "ã", "õ", "á" o "ü"
- **THEN** se muestra con la fuente del sitio, no con una de reserva

#### Scenario: Emojis
- **WHEN** un texto lleva un emoji
- **THEN** el emoji se muestra con la fuente de emojis del sistema

#### Scenario: Red lenta
- **WHEN** la fuente aún no ha llegado
- **THEN** el texto ya se ve con una fuente del sistema y cambia cuando llega

### Requirement: Textos con contraste suficiente
Todo texto de la interfaz, enlaces incluidos, SHALL tener un contraste de al menos 4,5:1 con el fondo sobre el que se muestra, y el indicador de foco al menos 3:1. Los colores puramente decorativos quedan fuera de esta regla, pero NO SHALL usarse para texto ni para el foco.

#### Scenario: Color de acento decorativo
- **WHEN** el token de acento tiene un contraste menor de 4,5:1 con el fondo
- **THEN** ningún texto, enlace ni foco usa ese token

#### Scenario: Cambio de un color de texto en un fork
- **WHEN** alguien cambia un token de color de texto a un valor con contraste insuficiente
- **THEN** la comprobación de estilos falla

### Requirement: Replies are shown below the sheet
The replies of a drawing SHALL be shown after the drawing's sheet, outside it, in a single column. The drawing page SHALL be the `drawing` block, containing its `sheet` element, which holds the `post` block and the `pager` block after it, and, when there are visible replies, the `replies` block after the `sheet`.

#### Scenario: Drawing with replies
- **WHEN** a drawing with visible replies is shown
- **THEN** `.drawing` contains `.drawing__sheet` and, after it, `.replies`; `.drawing__sheet` contains `.post` and `.pager`; and neither `.post` nor `.drawing__sheet` contains `.replies`

#### Scenario: Drawing without visible replies
- **WHEN** a drawing has no visible replies
- **THEN** `.drawing` contains only `.drawing__sheet`

### Requirement: Replies look like sticky notes
Every reply SHALL be shown as a sticky note of at least 360 × 360 CSS px, or the available width if the screen is narrower, which grows only if its content needs it. Its content SHALL be centred vertically, its text in roman, and its byline after the text, right-aligned, with the name in bold.

#### Scenario: Short reply
- **WHEN** a reply has one line of text
- **THEN** its note is a square of 360 px with the text and the byline centred vertically

#### Scenario: Reply at the length limit
- **WHEN** a reply has 300 characters
- **THEN** it fits in its note without the note growing

#### Scenario: Narrow screen
- **WHEN** the screen is 360 px wide
- **THEN** the notes fit the width, including their zigzag offset, without horizontal scroll and without any edge cut off

### Requirement: Consecutive notes never share a colour
Notes SHALL take their background from a cycle of four note colours defined as design tokens, by their position, and their text and byline from the ink of that colour: a dark shade of the same hue. Two notes next to each other on screen SHALL NOT share a colour: neither two consecutive direct replies, nor a reply to a reply and the note it is stuck to, nor the last reply to a reply and the next direct reply.

#### Scenario: Five direct replies
- **WHEN** a drawing has five direct replies
- **THEN** they are coloured 1, 2, 3, 4 and 1

#### Scenario: Replies to a reply
- **WHEN** a direct reply of colour 1 has three replies to it
- **THEN** they are coloured 3, 4 and 1, and the next direct reply is colour 2

#### Scenario: One reply to a reply
- **WHEN** a direct reply has one reply to it
- **THEN** that note has a colour different from the direct reply and from the next direct reply

#### Scenario: Note text contrast
- **WHEN** a note's text is shown on its colour
- **THEN** it uses that colour's ink, with a contrast of at least 4.5:1

### Requirement: Direct replies are separate, replies to a reply are stuck on
Direct replies SHALL be separate notes, slightly rotated and alternating left and right by position. Replies to a reply SHALL be notes as wide as the note they answer, stuck on top of the note before them: indented once, or less when the column has no room for the indent, overlapping it by less than its bottom padding, so they never cover its text or byline.

#### Scenario: Conversation
- **WHEN** a direct reply has a reply from the notebook
- **THEN** the notebook's note is as wide as the first one, indented, overlaps the bottom of the first note, and the first note's text and byline remain fully visible

#### Scenario: Conversation on a narrow screen
- **WHEN** a direct reply has a reply from the notebook and the screen is 360 px wide
- **THEN** both notes have the same width, the indent shrinks as needed (down to none), and no edge of either note is cut off

#### Scenario: Two direct replies
- **WHEN** a drawing has two direct replies
- **THEN** there is space between their notes, and one leans and moves to one side while the other leans and moves to the other side

### Requirement: The byline reads "name, date"
Wherever a name and a date appear together (the drawing, the replies and the index), they SHALL be separated by the dictionary's byline separator, which in Galician is a comma and a space.

#### Scenario: Reply byline
- **WHEN** Toquinho's reply from 16 hours ago is shown
- **THEN** its byline reads "Toquinho, há 16 h"

#### Scenario: Invalid date
- **WHEN** a reply's date cannot be parsed
- **THEN** the byline shows only the name, without a trailing comma

### Requirement: Site header
Every page SHALL start with a header, the `site-header` block, which scrolls with the page. At its start it SHALL have the `logo` element, which until there is a logo is the notebook's name from the dictionary ("caderno" in Galician) and links to the home. At its end it SHALL have the `index` element, the link to the index, which on the index page SHALL be marked as the current page.

#### Scenario: Header on a drawing
- **WHEN** a drawing is shown
- **THEN** above it there is a `header.site-header` with `.site-header__logo` reading "caderno" and linking to the home, and `.site-header__index` reading "Todos os desenhos" and linking to the index

#### Scenario: Header on the index
- **WHEN** the index is shown
- **THEN** `.site-header__index` is marked as the current page (`aria-current="page"`)

#### Scenario: Header on a status message
- **WHEN** the site shows a loading, error, empty or "not found" message
- **THEN** the header is shown above it

### Requirement: The pager links are arrows
The links of the `pager` block SHALL be arrows: images with no visible text, with a hidden label as their accessible name. The images SHALL be the site's own files, one per arrow, replaceable without changing code. Each arrow SHALL be a touch target of at least 44 × 44 CSS px. The index page SHALL have no arrows.

#### Scenario: Arrow without text
- **WHEN** an arrow is shown
- **THEN** it shows no visible text, its accessible name is the dictionary's ("Anterior" or "Seguinte"), and its tappable area is at least 44 × 44 px

#### Scenario: Index page
- **WHEN** the index is shown on a narrow screen
- **THEN** there is no bar and no arrow

### Requirement: Arrows beside the sheet or in a bottom bar
When the screen is wide enough for the sheet and both arrows side by side, the arrows SHALL be shown to the left and right of the sheet, towards its bottom, both pointing towards the sheet. When it is not, they SHALL be shown in a bar fixed at the bottom of the screen, with the same images, outside the phone's safe areas. The bar SHALL NOT cover any content when the page is scrolled to its end.

#### Scenario: Wide screen
- **WHEN** an intermediate drawing is shown on a screen 1024 px wide
- **THEN** the "previous" arrow is to the left of the sheet and the "next" arrow to its right, both in the lower part of the sheet and pointing towards it

#### Scenario: Narrow screen
- **WHEN** an intermediate drawing is shown on a screen 360 px wide
- **THEN** both arrows are in a bar fixed at the bottom of the screen, "previous" at the left and "next" at the right, and they stay there while scrolling

#### Scenario: End of the page on a narrow screen
- **WHEN** a visitor on a 360 px screen scrolls to the end of a drawing with replies
- **THEN** the last reply is fully visible above the bar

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

### Requirement: New sheet complete when prepared
When the drawing being turned to was prepared in advance, the uncovered sheet SHALL already show its image. Otherwise the turn SHALL start without waiting for the network, with the text, name, date and the reserved image slot from the catalogue, and the rest SHALL appear when it arrives.

#### Scenario: Neighbour prepared
- **WHEN** the visitor activates an arrow whose drawing has finished preparing, with the preparation started less than 60 seconds ago
- **THEN** the sheet that is uncovered or lands shows the drawing's image during the turn

#### Scenario: Neighbour not ready
- **WHEN** the visitor activates an arrow whose drawing is still being prepared
- **THEN** the turn starts without waiting for it, and the image appears in its reserved slot when it arrives

### Requirement: No page turn outside drawing-to-drawing navigation
The page SHALL change at once, with no page turn, when the system asks for reduced motion (`prefers-reduced-motion: reduce`), when the browser cannot animate the change, on the first page shown, between the index and a drawing, between a drawing and a status message, and when the same drawing is shown again.

#### Scenario: Reduced motion
- **WHEN** the visitor activates an arrow and the system asks for reduced motion
- **THEN** the new drawing is shown at once, without a turn or a fade

#### Scenario: First page
- **WHEN** the visitor opens the site at a drawing
- **THEN** the drawing is shown without a page turn

#### Scenario: From the index
- **WHEN** the visitor activates a drawing in the index
- **THEN** the drawing is shown without a page turn

#### Scenario: Browser without support
- **WHEN** the visitor activates an arrow in a browser without the View Transitions API
- **THEN** the new drawing is shown at once, as before this change

### Requirement: Quick navigation during a page turn
A new navigation during a page turn SHALL end that turn at once and SHALL show the drawing of the latest navigation. A page turn SHALL never leave the page showing a drawing other than the latest one requested. Clicks on the page during a turn SHALL NOT navigate, so a double click on an arrow moves one drawing.

#### Scenario: Back twice during a turn
- **WHEN** the visitor went two drawings older with "Seguinte" and then uses the browser's back action twice before the first turn back ends
- **THEN** the first turn ends at once, and the page ends showing the drawing the visitor started from

#### Scenario: Double click on an arrow
- **WHEN** the visitor double-clicks the "Seguinte" arrow
- **THEN** the page turns once and ends showing the next older drawing

### Requirement: Notes stick on with a bounce
Each direct reply SHALL appear the first time it enters the screen with a short bounce, as if pressed onto the page, keeping its tilt and offset, and the notes stuck on it SHALL then stick on the same way, one by one. Direct replies entering the screen together SHALL stick on one after another. The durations SHALL come from the design tokens.

#### Scenario: Notes in view on loading
- **WHEN** a drawing with three replies is shown on a screen tall enough to see them, and the system does not ask for reduced motion
- **THEN** the three notes stick on one after another with a bounce, each keeping its tilt

#### Scenario: Cascade of stuck-on notes
- **WHEN** a reply with two notes stuck on it comes into view
- **THEN** the reply sticks on first, then the first stuck-on note, then the second, each with a bounce and keeping its tilt

#### Scenario: Notes below the screen
- **WHEN** a drawing with replies is shown on a phone, with the notes below the screen, and the visitor scrolls down to them
- **THEN** each note sticks on with a bounce as it comes into view, and only once

#### Scenario: Notes arrive late
- **WHEN** the visitor is looking at a drawing whose replies arrive from the network after the page is shown
- **THEN** the notes in view stick on with a bounce when they arrive

### Requirement: Notes shown at once without motion
With reduced motion (`prefers-reduced-motion: reduce`), or when the browser cannot tell when a note is in view, every note SHALL be shown at once, without a bounce and without waiting to come into view.

#### Scenario: Reduced motion
- **WHEN** a drawing with replies is shown and the system asks for reduced motion
- **THEN** the notes are shown at once, without a bounce

#### Scenario: Browser that cannot tell what is in view
- **WHEN** a drawing with replies is shown in a browser without `IntersectionObserver`
- **THEN** the notes are shown at once, as before this change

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

### Requirement: Swipe hint in the bottom bar
When the main pointer is a finger, the bottom bar SHALL show the dictionary's swipe hint between the arrows, hidden from screen readers, and SHALL draw the arrows smaller while keeping a tappable area of at least 44 × 44 px. Otherwise, and beside the sheet, there SHALL be no hint. The bar SHALL still not cover any content at the end of the page.

#### Scenario: Swipe hint on a phone
- **WHEN** an intermediate drawing is shown on a 360 px touch screen
- **THEN** the bar shows "Passa a página deslizando o dedo" between the two arrows, the arrows are smaller than beside the sheet but still at least 44 × 44 px to tap, and a screen reader does not read the text

#### Scenario: Only one arrow
- **WHEN** the newest drawing is shown on a 360 px touch screen
- **THEN** the "next" arrow is at the right of the bar and the hint takes the rest of it, with its text centred in that space

#### Scenario: Narrow window without touch
- **WHEN** an intermediate drawing is shown in a 360 px window of a computer with a mouse
- **THEN** the bar shows only the two arrows

#### Scenario: Wide touch screen
- **WHEN** an intermediate drawing is shown on a 1024 px touch screen
- **THEN** the arrows are beside the sheet, as before, and there is no hint

#### Scenario: End of the page with the hint
- **WHEN** a visitor on a 360 px touch screen scrolls to the end of a drawing with replies
- **THEN** the last reply is fully visible above the bar, hint included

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

### Requirement: Token values come from the scale or from another token
A spacing token (margin, padding, gap, offset or overlap) SHALL take its value from the spacing scale. If its value follows from other tokens, as a font size times a line height or one colour from another, it SHALL reference them instead of repeating a number. A literal value SHALL be kept only when the number comes from outside the scale: an image's geometry, an object's size, a duration or a breakpoint.

#### Scenario: Spacing in the scale
- **WHEN** the style check reads the sheet's and the notes' padding, the notes' overlap, indent, nudge and zigzag offset
- **THEN** each one references a step of the spacing scale and none is a bare length

#### Scenario: Derived token
- **WHEN** the style check reads the text colour and the notes' line height
- **THEN** the text colour references the ink and the line height is computed from the notes' font size and the normal line height

#### Scenario: Changing a step of the scale
- **WHEN** someone changes the value of a step of the spacing scale in a fork
- **THEN** every spacing that uses that step changes without editing any other file

#### Scenario: Touch target
- **WHEN** a control that must be touchable (the pager arrows, the viewer's close button) is styled
- **THEN** its size is at least the touch target token, 44 px

#### Scenario: Notes still never cover the text
- **WHEN** the notes' overlap and bottom padding come from the scale
- **THEN** the overlap is still smaller than the bottom padding
