# Manual checklist — the Mac window

Sit down with the packaged app (`npm run app:build`, then open
`release/mac-arm64/Japanese Learning.app`) and work down the list. Each item is
one thing to do and what you should see. Tick it when you have done it and it
behaved as described; if it did not, leave it unticked and write a note under it.

The few items already ticked were performed by the coding agent on the packaged
app (built 2026-12-24) through the Chrome DevTools protocol, not with a mouse or
keyboard; each says how it was checked. Nothing else has been done by hand yet.

---

## Window

- [x] Launch the app. It opens the three-pane window (sidebar, list, detail
      under one toolbar), not the old single-column page.
      *Checked: DOM read over DevTools — `.win`, sidebar, list and detail
      present, no `.app-header`, console empty.*
- [ ] With the window at 1200 × 800, look at it. Sidebar, list and detail all
      show, nothing overlaps or is cut off.
- [ ] Drag the window down to its smallest size. All three panes still show
      and nothing overlaps.
- [ ] Try to drag the window narrower than 960 px or shorter than 560 px. It
      stops at that size.
- [ ] Resize and move the window, quit from the app menu (⌘Q), relaunch. It
      reopens at the same size and place.
- [ ] Enter full screen (View › Toggle Full Screen), quit, relaunch. It
      reopens at the earlier windowed size, not full screen.
- [ ] Put the window on an external monitor, quit, unplug the monitor,
      relaunch. The window opens fully visible on the remaining screen.
- [ ] Look at the traffic lights (red, yellow, green). They sit vertically
      centred in the toolbar band, level with the toolbar buttons.
- [ ] Drag the empty part of the toolbar. The window moves.
- [ ] Drag the top band of the sidebar (above "Library"). The window moves.
- [ ] Click a toolbar button and a sidebar item that sit in those bands. Each
      does its job and the window does not move.
- [ ] Hide the sidebar (⌃⌘S). The toolbar's buttons sit clear of the traffic
      lights, none underneath them.
- [ ] Click the red button. The window hides and the app stays in the Dock;
      click the Dock icon and it comes back at once, on the same item.
- [ ] Drag any file from Finder and drop it on the window. Nothing happens:
      the app stays as it was and the file does not open in the window.

## Sidebar

- [x] Look at the counts beside All, Vocabulary, Grammar notes, Sentences,
      each textbook and Grammar guide. Every one shows a number.
      *Checked: DOM read over DevTools — all seven counts filled in.*
- [ ] Click each sidebar item in turn. The toolbar title and the list change
      to that section, and the item shows as selected.
- [ ] Click Genki, then Quartet I, then Minna no Nihongo. Each lists only that
      textbook's words, grouped by chapter.
- [ ] Find a word that is in both Genki and Minna no Nihongo. Its row shows
      both tags, and its page lists a line for each.
- [ ] Open a verb that Minna no Nihongo lists twice in one lesson (いる,
      lesson 11). Both lines show under Textbook. A word in several lessons
      lists them in lesson order.
- [ ] Click the sidebar button at the left of the toolbar. The sidebar hides;
      click it again and it comes back.
- [ ] With the sidebar hidden, look above the list. A row of scope buttons
      (All, Vocab, Grammar, Sentences) appears; each one switches section.
- [ ] Hide the sidebar, quit, relaunch. It is still hidden. Show it again.

## Search and list

- [ ] Type an English word in the search field. Results appear as you type,
      only from the current section.
- [ ] Type Japanese with the real IME (for example はは, convert with Space,
      confirm with Enter). The composition is never interrupted; results
      update as you type, as before.
- [ ] While composing, press ↑, ↓ and Esc. They act on the IME candidate
      window, not on the list.
- [ ] In All, search for a common word. Results are grouped under headings.
- [ ] In Vocabulary, try each sort (Recently studied, あいうえお, Most seen,
      Chapter). The order changes to match; Chapter groups by chapter.
- [ ] In Vocabulary sorted by Chapter, scroll a long way. The group headers
      stick at the top cleanly and no row paints into the list header.
- [ ] Scroll to the bottom of a long list. More rows load without a jump.
- [ ] Press ↑ and ↓ in the list. The selection moves and the detail follows.
- [ ] Click a row, then click the detail pane. The selected row stays marked
      in a quieter colour.
- [ ] Switch to another app. The selected row shows the inactive-window colour.
- [ ] Move the pointer over rows without clicking. No row lights up as if it
      were selected.
- [ ] Type a search, press Esc. The search clears.

## Detail

- [ ] Open a word with furigana. The headword, reading and meaning are set
      cleanly in the chosen fonts, with ruby above the kanji.
- [ ] Open a word studied in many lessons. The plain lessons fold into a row
      of date buttons under "Studied on".
- [ ] Look at "Mentioned in". Each sentence shows its date, the word is
      highlighted, and "Show all" reveals the rest.
- [ ] Open a word with nested note lines. The indented lines show under their
      parent line.
- [ ] Open a word or grammar note with a "Related grammar" section. Clicking
      one opens that point in the Grammar guide.
- [ ] Click a date button in an occurrence row. Obsidian opens that lesson note.

## Grammar guide

- [ ] Open the Grammar guide (⌘5). Its count matches the sidebar, and the
      level buttons (All, N5–N2, Lessons) filter the list.
- [ ] Pick a category from the list header. Only that category's points show.
- [ ] Search in the guide. The list filters by title as you type.
- [ ] Open a point. The article reads cleanly: headings, formulas, examples
      with furigana.

## Grammar notes from the vault

- [ ] Open the Grammar guide with All selected. Your vault's grammar notes are
      listed first, each tagged Your notes with no JLPT tag; choosing a level
      or Lessons hides them.
- [ ] With Appearance Light, open the pages for `counters.md`,
      `transitive-intransitive-verbs.md` and `grammar-quick-reference.md`.
      Each shows its title, file path and content as written: headings,
      callouts, lists, examples and tables, with no stray Markdown marks.
- [ ] Set Appearance to Dark and read the same three pages. All text, including
      callouts, table headers and bold cells, reads comfortably.
- [ ] Open a page with a wide grid (empty top-left header cell) in a narrow
      window. The table scrolls sideways inside its own box, the pane does not,
      and no cell wraps.
- [ ] Scroll that grid sideways and look at the row labels in the first column.
      Write down here whether they stay in view or scroll out of sight.
- [ ] In All, search for a table's column header and click the Chart hit. The
      page opens scrolled to that column's header, with the whole column
      tinted.
- [ ] Search for one cell of a grid and click the Chart hit. The page opens at
      it, and only that cell is tinted.
- [ ] Search for a cell of a table that is not a grid and click the Chart hit.
      The page opens at it, and the whole row is tinted.
- [ ] Search for a word from your lessons that a table also holds. The word
      opens by itself; the Chart hit is listed above Words and opens only when
      you choose it.
- [ ] Edit a note in Obsidian, wait a second, switch to another section and
      back to the Grammar guide, and open that page. It shows the edit, without
      a restart.
- [ ] Add a scratch note in `grammar/` with a table holding a word from your
      lessons that no other table has. Search that word in All, leave the Chart
      hit unclicked, delete the scratch note, wait a second, then click the
      hit. The detail pane shows only a "Couldn't load" message; the list,
      search and other pages still work.
- [ ] Run `npm run app:build` and open the new app. The note pages are in the
      Grammar guide, and a Chart hit from All opens at its spot.

## Dictionary and kanji

Run `npm run dict:build` before `npm run app:build`. Where an item adds a
scratch line to a lesson's Vocabulary block, delete the line afterwards.

- [ ] With Appearance Light, open a noun, a verb, a する-verb, a kana word and
      a phrase from your vocabulary. Each shows the Dictionary and Kanji
      sections that apply (a kana word has no Kanji section), and nothing is
      cut off. For a する-verb the dictionary lists without する (the app found it
      by taking する off), the tag line starts with the dictionary spelling and
      reading.
- [ ] Set Appearance to Dark and open the same five words. All text in both
      sections reads comfortably.
- [ ] Add the scratch line `休会前海近光忙持猫花都熱社病離初買適 - parts check`,
      open that word and click Show all under Kanji. The parts lines show
      亻 𠆢 丷 刂 𠂉 辶 ⺌ 忄 扌 氵 犭 艹 阝 耂 灬 礻 疒 禸 衤 罒 啇 as characters,
      with no empty boxes. Look hardest at 𠆢 (in 会) and 𠂉 (in 海).
- [ ] With that word still open, repeat the check with each Japanese text font:
      Gothic, Rounded, Textbook and Mincho. Then try each headword font.
- [ ] Open Settings with data less than a month old. Under Sources it shows the
      data's date and the three credits, with no warning.
- [ ] Open Settings with data more than a month old (to see it early, set the
      Mac's date two months ahead, then set it back). It also says to refresh
      the data.
- [ ] In the installed app, click each of the three source links in Settings.
      Each opens its page in the browser.
- [ ] Open a word from Dictionary review and click Use this entry. The section
      shows that entry, and the word leaves the review list.
- [ ] On the same word, click Change and use another entry. The section shows
      the new one.
- [ ] On another waiting word, click None of these. The section says you chose
      none of the entries, with a Change button.
- [ ] Click Change, then Cancel. The page goes back to what it showed, and
      nothing is saved.
- [ ] Settle a few waiting words. The Dictionary review count falls by one
      each time.
- [ ] Add a scratch word that fits several entries and is not yet in your notes
      (for example `かみ - paper, hair`), then click back on the app's window.
      The Dictionary review count rises.
- [ ] Close the window with the red button, so the app keeps running. Add
      another such word to a note, then click the Dock icon. The Dictionary
      review count rises without a reload.
- [ ] Quit (⌘Q) and reopen the app, then open a word you chose an entry for.
      The choice is still there.
- [ ] Quit the app (⌘Q) first: while the old copy is open, opening the new one
      only brings the old window forward. Run `npm run dict:build` and
      `npm run app:build`, open the new app and open the same word. The choice
      is still there.
- [ ] Quit the installed app (⌘Q), since it uses the same port, and run
      `npm run dev`. Open http://localhost:5173 and choose an entry for a
      waiting word. It saves, with no "Couldn't save your choice." line.
- [ ] Open the installed app, which has the reference file inside it. A word
      page shows the Dictionary and Kanji sections.
- [ ] Quit the app. In Finder, right-click it, choose Show Package Contents and
      rename `Contents/Resources/dict-data/reference.db`. Open the app. Word
      pages show your notes only, Dictionary review is not in the sidebar, and
      Settings says the dictionary data is not installed. Quit and rename the
      file back.

## Settings

Contrast for all ten theme and appearance combinations is enforced by the
theme test (`web/src/lib/theme.test.ts`: every text pair at least 4.5:1, icons
and focus rings at least 3:1; 374 checks passed on 2026-12-24). The items below
are the by-eye half.

- [ ] Open Settings from the sidebar foot. The panel opens beside it; click
      outside it and it closes.
- [ ] Pick 瑠璃と月 with Appearance Light, then Dark. Both read comfortably;
      nothing feels low-contrast or off.
- [ ] Same for 若草, Light and Dark.
- [ ] Same for 桔梗, Light and Dark.
- [ ] Same for ポニョ, Light and Dark.
- [ ] Same for 辞書, Light and Dark.
- [ ] Set Appearance to Dark, right-click in the search field and look at the
      title-bar controls. The native menu and the controls are dark; set Light
      and both are light.
- [ ] Set Appearance to Auto, switch macOS between Light and Dark in System
      Settings. The app follows at once, without a relaunch.
- [ ] Try each headword font and each Japanese text font. The detail pane
      changes to match.
- [ ] Switch English definitions between Serif and Sans. The meanings change.
- [ ] Try each text size. The list and detail text grow and shrink together.
- [ ] Change theme, appearance and a font, quit, relaunch. All three are kept,
      and the window opens in the right colours with no flash of another.

## Toolbar and menus

- [x] Choose each View menu section item (All, Vocabulary, Grammar Notes,
      Sentences, Grammar Guide). Each switches to that section.
      *Checked: each menu item's click handler run in the main process over
      the Node inspector; toolbar title read after each.*
- [x] Choose Go › Back and Go › Forward. Each moves one step; at either end of
      history it does nothing and the toolbar button is disabled.
      *Checked: as above, including 12 extra Backs and Forwards past each end.*
- [x] Choose View › Show/Hide Sidebar twice, View › Search, and the app
      menu's Settings… twice. The sidebar hides and returns, the search field
      takes focus, Settings opens and closes.
      *Checked: as above.*
- [x] With a grammar point open, choose Word › Look Up on Jisho and
      Word › Open in Obsidian. Nothing happens and no error shows; the two
      toolbar buttons are disabled.
      *Checked: as above; the main process's link opener recorded no call.*
- [x] Open the View menu. There is no Toggle Developer Tools item.
      *Checked: application menu structure read in the main process of the
      packaged app.*
- [ ] Open a word, click Look up on Jisho in the toolbar. The browser opens at
      that word's Jisho page.
- [ ] With the same word, choose Word › Look Up on Jisho (⇧⌘J). The same page
      opens, once.
- [ ] Click Open in Obsidian in the toolbar. Obsidian opens the word's most
      recent lesson note (or its textbook file).
- [ ] Choose Word › Open in Obsidian (⇧⌘O). The same note opens, once.
- [ ] Press ⌘1, ⌘2, ⌘3, ⌘4, ⌘5 on the keyboard. Each switches section once.
- [ ] Press ⌃⌘S once. The sidebar hides (not hides and comes back); press
      again and it returns.
- [ ] Press ⌘, once. Settings opens; press again and it closes.
- [ ] Open a few words, press ⌘[ once. It goes back exactly one step; ⌘] goes
      forward one step.
- [ ] Press ⌘F. The search field takes focus with its text selected.
- [ ] Copy and paste in the search field with ⌘C / ⌘V. Both work.

## Keyboard only

Put the mouse aside for this group.

- [ ] Press Tab from the top. Focus goes sidebar sections → Settings button →
      toolbar buttons (the enabled ones) → search field → scope bar (Grammar
      guide, or with the sidebar hidden) → list header pop-up (absent while
      searching) → list → detail, with a visible focus ring at every stop. The
      list shows focus as the selected row's solid fill, and as a ring when no
      row is selected (for example a search with no matches).
- [ ] In the sidebar, reach each section and press Space or Return. It opens.
- [ ] Reach the Settings button, open it, Tab through every control, change
      one, press Esc. The panel closes and focus returns to the Settings button.
- [ ] Press / anywhere outside a text field. The search field takes focus.
- [ ] Tab to the list, use ↑ / ↓. The selection moves and the detail follows.
- [ ] Tab into the detail pane, reach a date button and a related-grammar
      link, press Return. Each does its job.
- [ ] Tab to the toolbar buttons (sidebar, Back, Forward, Jisho, Obsidian)
      and press Space on each. Each works.

---

## Wide windows, kanji words and forms

- [ ] Open a verb written with kanji. Make the window full screen on a wide display, then drag it narrower down to the smallest it goes. The page goes from three columns to two to one, and at no width is anything cut off, overlapping or scrolling sideways. Repeat with the sidebar hidden (⌃⌘S).
- [ ] At a width that shows two or three columns, step through the list with ↓. The first line of every page starts at the same place, also on a grammar note and while a page loads.
- [ ] Repeat the first item with Text size Small and with Large.
- [ ] Tab through a word page that shows three columns. The order is Dictionary, Forms, Kanji, then your notes.
- [ ] Under a kanji, "Your words with …" lists other words of yours written with that kanji. Press one: its page opens with its textbook tag, lesson count and dates, and Back (⌘[) returns. A list longer than five has "Show all N".
- [ ] Open a verb, an い-adjective, a な-adjective and a noun you noted with する. Each has a Forms table and its forms are right. A noun, an adverb and a word waiting for a dictionary choice have none.
- [ ] In one or two columns a verb's table shows five rows and "Show all 11". In three columns it shows whole, with no button.
- [ ] With VoiceOver on, move through a Forms table. Each cell is read with its row and column heading.

---

## Known and deliberately left

- 64 words (mostly Genki, e.g. 無理, 有名) still show their reading in
  parentheses inside the term: a parser limitation that predates this
  redesign, tracked separately.
- Grammar articles drop a heading that has nothing under it before the next
  heading, including headings that only group sub-headings.
- After Back to a list that had been scrolled far down, the list reloads from
  its first page.
