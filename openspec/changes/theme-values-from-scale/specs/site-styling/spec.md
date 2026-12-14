# Spec Delta

## ADDED Requirements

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
