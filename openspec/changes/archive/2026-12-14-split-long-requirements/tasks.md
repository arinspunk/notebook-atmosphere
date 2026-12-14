# Tasks

This change touches only the specs: its deltas reach the main specs when it is archived. There is no code to write.

## 1. Check the deltas

- [x] 1.1 Compare each split requirement with its current version in `openspec/specs/` and check that no meaning was lost or added. Every sentence of the old description is either in the shortened requirement or in one of the new ones, translated where it was in Spanish. The only intended difference is in "Rings during the page turn": the old rings fade out towards an older drawing, as `page-turn-rings-away` in `src/styles/components/page-turn.css` does. Verify by reading both versions side by side.
- [x] 1.2 Verify that `openspec validate split-long-requirements --strict` passes.
- [x] 1.3 In a copy of the project's `openspec/` folder outside the repository, run `openspec archive split-long-requirements -y` and then `openspec validate --specs --strict`. Verify that all seven specs pass and that the merged `drawing-catalog` and `site-styling` specs have the renamed and new requirements, with no description over 500 characters. Delete the copy.

## Workflow follow-up

- Archive the change in the repository and verify that `openspec validate --specs --strict` passes for all seven specs.
