# Contract: guide text

Status: key structure, writing rules, and the English base text of the guide (FR-011 to FR-016, FR-034).
The text lives in `frontend/src/lib/i18n/en.json` and `ar.json` under `guide.*` (research R2). The step numbers live in `steps.ts`, not in the text.

## Writing rules

1. Write each sentence new for the app. Work from the step table in [spec.md](../spec.md), not from the source page.
2. Do not use the method author's name, any sentence or phrase of the source page, or the essay.app brand (FR-016, SC-008).
3. Use the simple-English rules of the project: short sentences, active voice, one instruction for each sentence, condition first.
4. Address the writer as "you". Use the same term for the same thing in all steps: "outline item", "paragraph", "version", "word target", "draft target", "reading list".
5. Put numbers in placeholders (`{min}`, `{max}`, `{target}`), never as digits in the text. The i18n layer formats them with Western digits.
6. Never write essay text, topic ideas, or example sentences for an essay (FR-017, Principle III).
7. The Arabic text has the same meaning, the same placeholders, and the same terms in each step. The user checks it in the final review (Principle II).

## Keys

| Key | Use |
|---|---|
| `guide.title` | Tab name and pane header: "Guide" |
| `guide.step.<id>.name` | Step name in the list and the header |
| `guide.step.<id>.goal` | One sentence |
| `guide.step.<id>.do.1` to `.do.4` | What to do, one action for each key |
| `guide.step.<id>.numbers` | Target numbers, with placeholders |
| `guide.step.<id>.done` | When the step is done |
| `guide.step.<id>.tool` | Label of the tool button (FR-015) |
| `guide.intro.title`, `guide.intro.1` to `.5` | "Before you start" note (FR-013) |
| `guide.advice.<id>` | General advice (FR-014) and count advice |
| `guide.progress.<id>` | Count lines with placeholders |
| `guide.state.<n\|d\|s>`, `guide.state.current`, `guide.state.met`, `guide.state.noLongerMet` | List marks and their accessible names |
| `guide.action.*` | Buttons: Mark done, Skip, Back, Next step, Mark as not done, Turn on, Turn off, Start again, Hide guide |
| `guide.rebuild.*`, `guide.trial.*`, `guide.finished.*` | Step 8 and step 9 views and dialogs |
| `guide.offer.*` | Offer banner (research R15) |

## English base text (steps)

The implementer can edit the wording. The meaning and the numbers must stay.

| Step | name | goal | do | numbers | done |
|---|---|---|---|---|---|
| 1 | Topic | Pick a question that you want to answer. | Write down about ten questions that interest you. You can use an essay note. Pick the one that you care about most. Write it as a question in the topic field. | About {count} candidate questions, if nobody gave you a topic. | The essay has a topic, and you mark the step as done. |
| 2 | Length | Decide how long the essay will be. | Set the word target. Plan a first draft that is longer than the target, so that you can cut later. | Draft target: {draft} words ({target} x 1.25). | The essay has a word target. |
| 3 | Reading list | Collect material before you argue. | Add one book or article on each line. Start with general sources, then follow their references. A rough list is enough to continue. | {min} to {max} entries for a target of {target} words. | The list has at least {min} entries. |
| 4 | Outline | State your argument as a list of sentences. | Write one full sentence for each point of your answer. Put the points in the order of the argument. Above {limit} words, add sub-items under the main items. | {min} to {max} main items. | The outline has at least {min} main items. |
| 5 | First draft | Turn each outline item into a paragraph. | Write fast and do not polish. If you are stuck on an item, go to the next item. Come back later. | One paragraph of {min} to {max} sentences for each item. About {draft} words in total. | Each main item has its paragraph. |
| 6 | Edit | Make each sentence, word, and paragraph work. | Read each paragraph in context. Make unclear sentences clear. Expand each paragraph that is too short. | Each paragraph has at least {sentences} sentences or {words} words. | You mark the step as done. |
| 7 | Rewrite and reorder | Make a stronger second draft. | Write at least {versions} versions of each sentence and keep the best one. Then reorder sentences and paragraphs. Read the whole essay again. | {versions} versions for each sentence, the original included. | Each sentence has {versions} versions, and you mark the step as done. |
| 8 | Rebuild | Test the structure of the essay from memory. | If you can, wait {days} days. Write a new outline without the essay in view. Then place each old paragraph under a new item, or set it aside. | {min} to {max} main items. Wait {days} days or more. | The new outline has at least {min} main items, all material is placed, and you mark the step as done. |
| 9 | Finished? | Decide if the essay is finished. | Rewrite one sentence or one paragraph. Compare the new version with the old one. | One trial version. | The new version is not clearly better. |

## English base text (other)

| Key | Text |
|---|---|
| `guide.intro.title` | Before you start |
| `guide.intro.1` to `.5` | Use a large screen and a good keyboard. Sit so that you can work for an hour. Sleep and eat well before a long session. Turn off notifications. Keep the essay open in this app only. |
| `guide.advice.draftFirst` | Write first and edit later. Editing during the draft slows you down. |
| `guide.advice.readMore` | If you have nothing to say, you need more material. Read more, then try again. |
| `guide.advice.skipItem` | Stuck? Go to the next item. |
| `guide.advice.tooLong` | The outline has more than {max} main items. Merge items, or move some under others. |
| `guide.advice.subOutline` | Your target is above {limit} words. Add sub-items under the main items. |
| `guide.advice.smallTarget` | For a short essay, the outline numbers are a guide only. |
| `guide.offer.text` | Use the step-by-step guide for this essay? |
| `guide.trial.question` | Is the new version clearly better? |
| `guide.finished.mark` | Finished |
| `guide.finished.remove` | Remove finished mark |

## Originality check (SC-008)

- `frontend/src/lib/guide/originality.test.ts` fails when a `guide.*` value in `en.json` or `ar.json` contains `essay.app` or a name from a banned-name list in the test.
- The implementer fills the banned-name list from the source page in phase 10. The list stays in the test file only.
- A person compares each English step text with the source page once, in phase 10, and records the result in the phase report.
