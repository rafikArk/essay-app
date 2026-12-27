# Text review of en.json, ar.json, demo essays, and the desktop entry (agent report, 2026-12-27)

Read-only review by a check agent. Nothing in the app changed. The user decides which rows to apply.

## Text review of essayApp (read-only, nothing changed)

I read all 688 key pairs in en.json and ar.json, the 22 tour steps, the six Arabic demo essays with manifest.json, and `build/linux/essayapp.desktop`.

**Digits:** I found no digit issue. ar.json uses 0 to 9 everywhere, which D98 requires for the interface. The Arabic demo prose has no typed digits. Its list and footnote markers are generated, so D63 and D99 apply to them.

**Planted errors:** I skipped "مزدحمهه" and the other errors that `NOTES.md` lists as intentional.

### Issues per area

| Area | Issues |
|---|---|
| 1. English `tour.*` | 16 |
| 2. Arabic `tour.*` | 12 |
| 3. Arabic demo essays | 4 (all low) |
| 4. 006 guide strings (ar) | 10 |
| 5. 002, 004 and 005 strings (ar) and the desktop entry | 20 |
| 6. Term clashes across ar.json | 18 |
| 7. "Missing" text with an essay open | 8 keys (steps 6, 11–15, 17, 21) |

### Top issues (most serious first)

| # | Key or file:line | Current | Problem | Suggested |
|---|---|---|---|---|
| 1 | tour.step.method.rewrite.missing (en) | "The Rewrite button keeps several versions…" | The real label is "Rewrite the sentence". TopBar takes it from `labelOf('editor.rewrite')`, which gives `shortcuts.rewrite`. | "The Rewrite the sentence button in the top bar keeps several versions of the sentence at the cursor." |
| 2 | tour.step.method.rewrite.missing (ar) | "يحفظ زر «إعادة الصياغة»…" | The real label is «إعادة صياغة الجملة». | "يحفظ زر «إعادة صياغة الجملة» في الشريط العلوي عدة صيغ للجملة التي فيها المؤشر." |
| 3 | tour.step.method.reorder.missing (ar) | "بـ«إعادة الترتيب» تنتقل جمل النص…" | Grammar error: "تنتقل" does not take بـ here. | "بـ«إعادة الترتيب» تنقل جمل النص وفقراته وأقسامه داخل المحرر." |
| 4 | import.dropped.charts (ar) | "المخططات" | This is the Outline word (المخطط). The import report reads "Left out: outlines". | "الرسوم البيانية" |
| 5 | find.close and search.close (ar) | Both "إغلاق البحث" | Two different controls have the same name. A screen reader user cannot tell them apart. | find.close: "إغلاق شريط البحث". search.close: "إغلاق البحث في المكتبة". |
| 6 | export.format (ar) | "الصيغة" | "صيغة" is the Rewrite word for a sentence version (28 keys). | "نوع الملف" (matches import.error.unsupported_type) |
| 7 | tour.section.guide, tour.step.guide.view.title (en, ar) | "Guided mode" / "الوضع الموجَّه" | The UI calls this feature "Guide" / "الدليل" (guide.title, "Turn on guide", "Guide tab"). | "The guide" / "الدليل" |
| 8 | guide.trial.question, guide.trial.keepTrial (ar) | "النسخة الجديدة", "النسخة التجريبية" | guide.step.finished.do.2, .numbers and .done call the same trial version "صيغة". "نسخة" is the History word. | "هل الصيغة الجديدة أفضل بوضوح؟", "الإبقاء على الصيغة التجريبية" |
| 9 | tour.step.writing.mixed.missing (en, ar) | "This place has no such text now." / "لا يوجد هنا نص كهذا الآن." | "This place" and "such text" point to nothing clear. | "No mixed text shows here now." / "لا يظهر هنا الآن نص يجمع اللغتين." |
| 10 | tour.step.method.notes.missing (en, ar) | "…and this pane makes them." / "ومن هذه اللوحة تُكتب" | A pane does not make notes. The real control is the "Add essay note" button. | "The Add essay note button in this pane adds one." / "ويضيف زر «إضافة ملاحظة للمقال» في هذه اللوحة ملاحظة." |
| 11 | tour.step.method.target.missing (en) | "The Set target control…" | No other tour text uses "control". The other steps say "button". | "The Set target button in the status bar…" |
| 12 | tour.step.writing.library.body (ar) | "ولكل منها لون ورمز" | The real control label is "الأيقونة" (group.icon). | "ولكل منها لون وأيقونة" |
| 13 | target.title, target.name, guide.step.length.* (7 keys) vs the tour and history.restore.* (5 keys) | "الهدف من الكلمات" vs "هدف الكلمات" | Two words for "word target". "الهدف من" also reads as "the purpose of". | "هدف الكلمات" everywhere |
| 14 | shortcuts.allPanes, shortcuts.nextPane, shortcuts.previousPane | "الألواح", "اللوح التالي" | 11 other keys use "لوحة". | "إظهار كل اللوحات", "اللوحة التالية", "اللوحة السابقة" |
| 15 | outline.link, itemMenu.label, shortcuts.linkBlock, shortcuts.goToItem, toolbar.blockType, shortcuts.area.editor-blocks | "الكتلة", "نوع الفقرة", "فقرات المحرر" | Three words for "block". "فقرة" also means paragraph. | "المقطع", as in reorder.blocks.*: "نوع المقطع", "مقاطع المحرر", "ربط المقطع الحالي بهذا البند" |
| 16 | guide.action.markDone, guide.action.markNotDone, guide.step.{topic,edit,rewrite,rebuild}.done | "تعليم كمنجزة", "وتُعلِّم الخطوة كمنجزة" | "كـ" plus an adjective copies the English "as". | "وضع علامة الإنجاز", "إزالة علامة الإنجاز", "وتضع على الخطوة علامة الإنجاز" |
| 17 | empty.guide.reason (ar) | "يقودك الدليل في طريقة كتابة المقال خطوة بعد خطوة." | Uses "طريقة" where 7 keys use "منهج". It is also a third form of "step by step". | "يأخذ الدليل بيدك في منهج كتابة المقال خطوة بخطوة." |
| 18 | The 8 "missing" keys | "With no essay, the New essay button comes first." | See answer 7. | See answer 7. |
| 19 | history.saveFailed (ar) | "أخلِ بعض المساحة" | error.storage_full and import.error.storage_full use "أفرغ". | "أفرغ بعض المساحة على القرص، ثم حاول مرة أخرى." |
| 20 | error.export_pdf (ar) | "صدِّر إلى تنسيق آخر" | "تنسيق" is the word for text formatting. This clashes on "file format". | "صدِّر إلى نوع ملف آخر" |
| 21 | import.error.protected_or_old (ar) | "احفظه بصيغة ‎.docx" | Same "صيغة" clash as row 6. | "احفظه بامتداد ‎.docx دون كلمة مرور." |
| 22 | target.set, target.apply, target.remove, guide.list.goTo, guide.rebuild.again | "حدد هدفًا", "حدد", "أزل", "انتقل", "ابدأ إعادة بناء جديدة" | These buttons use the imperative. Most buttons use the verbal noun. | "تحديد هدف", "تحديد", "إزالة", "الانتقال", "بدء إعادة بناء جديدة". If target.set changes, tour target.missing must change with it. |
| 23 | search.place.topic (ar) | "السؤال" | Six keys use "الموضوع" for "topic". | "الموضوع" |
| 24 | export.untitled (ar) | "بدون عنوان" | list.untitled uses "بلا عنوان". | "بلا عنوان" |
| 25 | search.cut (ar) | "{shown} من أصل {total} من المقالات." | Awkward double "من", and the count noun does not agree. | "المقالات المعروضة: {shown} من {total}. أضف كلمة لتضييق البحث." |
| 26 | tour.step.method.target.body (en, ar) | "it can give a draft target too… opens the target" / "يريك كم قطعت" | The English is vague. The Arabic is colloquial. | "A word target shows your progress. It also shows a draft target. … {key:app.wordTarget} opens the word target." / "يريك هدف الكلمات مدى تقدّمك…" |
| 27 | tour.step.transfer.import.body, .own (en) | "opens the file choice" | Not plain English. | "opens the file dialog" (ar: "نافذة اختيار الملفات") |
| 28 | tour.step.history.find.body (en, ar) | "It can ignore case…" | The real control is "Match case", so the text names its opposite. | "It can match case and ignore Arabic diacritics." / "ويمكنه مطابقة حالة الأحرف وتجاهل التشكيل." |
| 29 | About 10 `tour.*` keys (en) | "makes an essay", "makes a group", "…makes one" | The UI says "create" (empty.noEssay.reason, empty.group.reason). | "creates" |
| 30 | tour.step.writing.editor.body, tour.step.comfort.panes.body (en) | "shows its key", "Their keys are" | Step 10 and the dialog say "shortcut". | "shows its shortcut", "Their shortcuts are" |
| 31 | tour.step.writing.library.body (ar) | "وتنشأ مجموعة جديدة بالاختصار" | Without vowel marks, this reads as "a group arises". | "وتُنشئ مجموعة جديدة بالاختصار" |
| 32 | guide.step.length.numbers (ar) | "هو الهدف، {target} كلمة، مع زيادة الربع." | The sentence does not flow. | "أي الهدف ({target} كلمة) مع زيادة الربع." |
| 33 | tour.step.start.welcome.body (en, ar) | Literal "PageDown", "PageUp", "Escape" | Other steps use slots. These names go out of date if the keys change. | {key:tour.next}, {key:tour.previous}, {key:tour.exit} |
| 34 | outline.count, outline.countOne (ar) | "(يُنصح بين 10 و15)" | Ungrammatical: "ما" is missing. | "(يُنصح بما بين 10 و15)" |
| 35 | build/linux/essayapp.desktop GenericName[ar] | "محرر المقالات" | "المحرر" is the UI word for the editor. The English is "Essay Writer". Name[ar] and Comment[ar] are good. | "تطبيق كتابة المقالات" |
| 36 | tour.step.method.notes.body (en) | "the Set aside list" | It is a tab (method.tab.setAside). | "the Set aside tab" |
| 37 | guide.restart.message (ar) | "…والملاحظات والصيغ" | "Versions" is ambiguous here. The Arabic picked sentence versions, not History versions. | Confirm what is meant. Use "والنسخ" if it means History versions. |
| 38 | tools/demo/content/ar/writing.md:36 | "واحدة بعد أخرى" | Less natural. | "واحدةً تلو الأخرى" |
| 39 | tools/demo/content/ar/method.md:33 | "إن الحكام هم من رسموا المدن" | "هم من" copies the English construction. | "هم الذين رسموا المدن" |
| 40 | ar/*.md and the setAside text in manifest.json | "أحدا، أولا، جيدا، قطا" | The demo omits tanween. The UI writes it ("أولًا"). This is optional because the demo is consistent with itself. | "أحدًا، أولًا، جيدًا" if the demo must match the UI |

Smaller items not in the table (all low):
- list.duplicate "تكرار" would read better as "إنشاء نسخة".
- "You cannot undo this" has three Arabic forms (note.delete.message, history.*, trash.*).
- find.replaceNotSaved and find.saveFailed have the same English but use "ولذلك" and "لذلك".
- import.error.storage writes "تعذر", while other keys write "يتعذّر".
- "Rename" is "إعادة التسمية" in group.rename and "إعادة تسمية" in history.rename.
- "Move up" is "لأعلى" in some keys and "إلى أعلى" in others.
- guide.state.d "تمت" differs from "منجزة".
- guide.step.reading.goal "تحاجج" would read better as "تبني حجتك".
- guide.rebuild.outlineDone "انتهى" would read better as "اكتمل".
- writing.md:13–15 has list items in the accusative under a heading. This is acceptable as an implied object.
- tour.section.comfort "Comfort" is vague.
- tour.step.history.versions.body says "opens", but the key toggles.
- tour.button "جولة في التطبيق" differs from shortcuts.area.tour "جولة التطبيق".

Apart from rows 38–40, the Arabic demo essays are natural and correct.

### Answer 6: term clashes in ar.json

| Concept | Variants (key count) | Recommend |
|---|---|---|
| pane | لوحة/لوحات (11), لوح/ألواح (3: shortcuts.allPanes, nextPane, previousPane) | لوحة |
| tab | تبويب (3), علامة التبويب (2: shortcuts.previousTab, nextTab) | تبويب |
| block | مقطع (6: reorder.blocks.count.*), كتلة (4), فقرة (2: toolbar.blockType, shortcuts.area.editor-blocks) | مقطع |
| icon | أيقونة (1: group.icon), رمز (1: tour library.body) | أيقونة |
| word target | الهدف من الكلمات (7), هدف الكلمات (5) | هدف الكلمات |
| method | منهج (7), طريقة (1: empty.guide.reason) | منهج |
| topic | الموضوع (6), السؤال (1: search.place.topic; tour header.missing mixes "سؤال موضوعه") | الموضوع; keep سؤال only where the English says "question" |
| rewrite/trial version | صيغة (28, including guide.step.finished.*), نسخة in the trial (2: guide.trial.question, keepTrial) | صيغة; keep نسخة for History versions and copies |
| file format | صيغة (2: export.format, import.error.protected_or_old), تنسيق (1: error.export_pdf) | نوع الملف (and "امتداد" for an extension) |
| chart vs outline | المخططات (1: import.dropped.charts) vs المخطط (Outline, many keys) | الرسوم البيانية for charts |
| free disk space | أفرغ (2), أخلِ (1) | أفرغ |
| step by step | خطوة بخطوة (1), خطوة بعد خطوة (1), خطوةً خطوة (1) | خطوة بخطوة |
| guide feature | الدليل (many), الوضع الموجَّه (2 tour keys) | الدليل |
| set aside | النص المُنحّى (7), المُنحّى جانبًا (3) | المُنحّى جانبًا as the label (tab, shortcut area, search place); النص المُنحّى inside sentences |
| untitled | بلا عنوان (1), بدون عنوان (1) | بلا عنوان |
| find vs search | البحث for both (16); find.close and search.close are identical | find: "شريط البحث" / "البحث في المقال"; search: "البحث في المكتبة" |
| done | منجزة (6), تمت (1: guide.state.d) | منجزة |
| button verb form | imperative (6: target.set, target.apply, target.remove, guide.list.goTo, guide.rebuild.again, tour.offer.start), verbal noun (most buttons) | verbal noun |

### Answer 7: the "missing" text when an essay is open

**How the condition works:**
- `stepTextKeys` in `frontend/src/lib/tour/steps.ts` uses the `missing` key whenever `prepare` returns `ok: false`.
- `inEssay` returns `missing('new-essay')` only when no essay can open.
- In a normal library, the tour keeps the open essay or opens the first one (`screens.ts:33-34`). So "no essay" in practice means an empty library.
- When an essay is open, each step's own check gives a different fallback, but the text uses the same `missing` key:
  - mixed → `editor`
  - outline → `method-pane`
  - target → `word-target`
  - rewrite → `rewrite-button`
  - reorder → `editor`
  - notes → `method-pane`
  - versions → `save-version`
  - guide → `guide-toggle`

**Two more steps have the same problem:**
- Step 14 (reorder). This case is rare.
- Step 21 (guide). This case is common, because the guide is off for an own essay.

**Why the current text does not work:** The English "With no essay, the New essay button comes first." reads like a statement about the screen. With an essay open, it contradicts what the user sees. The Arabic "وإن لم يكن لديك مقال بعد" is a real condition, so it reads correctly in both cases. It needs only the more exact "library" wording.

**Proposed last sentence, for all 8 keys:**
- en: "If the library has no essays, create one first with the New essay button."
- ar: "وإن كانت المكتبة خالية من المقالات، فأنشئ مقالًا أولًا بزر «مقال جديد»."

**First sentences:** Step 6 must also change its first sentence (row 9), because "This place has no such text" is not clear in either case. The other first sentences already name the button that adds the missing content, so they are true in both cases.

**Optional code fix:** add a separate `noEssay` text, chosen when the fallback is `['new-essay']`. Each text could then name only what the user sees.
