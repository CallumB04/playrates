# TikTok Studio

Callum opens TikTok in the browser pane; the upload page is
`https://www.tiktok.com/tiktokstudio/upload`, **Photos** tab.

The scripted steps below live in `studio.js` beside `SKILL.md`: `pickTag`,
`_rows` and `_pick` for the sound, `_when(day, "hh", "mm", nextMonth)`, and
`_check()`, which reads everything back before Schedule. A navigation wipes
them, so `cat` the file and run it through `javascript_tool` after every
page load. Don't rewrite them from memory: on 2026-11-25 they had to be dug
out of an old transcript.

- **One post at a time, at a person's pace.** The 21 October collapse
  followed fourteen scripted uploads in two hours. Type at normal speed,
  don't hurry between steps, and never queue more than the days Callum has
  asked for in one sitting. Leave 15 minutes between one post's Schedule
  and the next upload: start `sleep 900` as a background command and open
  the next upload when it reports back. Callum can waive the gap for a
  batch (he did once on 2026-12-07); that holds for that batch only.
- **Uploading is Callum's job**: the pane can't hand files to TikTok. Open
  the upload page, then ask with AskUserQuestion naming `out/<name>/slides`
  (Select photos, open the folder, Ctrl+A, Open), with two options, "Files
  are uploaded" and "Skip this one" (it refuses a single option). Check
  every slide is in, in order. Right after an upload a screenshot can show
  a blank page with the loading dots while the form is already there: read
  the `1/<n>` slide counter from the page text, then screenshot again a few
  seconds later to see the order. Zoom on the thumbnails and read each
  slide's number: on 2026-12-07 two of four uploads arrived shuffled (cover,
  1, 2, 5, outro, 3, 4) though the files sort correctly. Drag a thumbnail
  with `left_click_drag` onto the one it should sit before, one move at a
  time, and zoom again after each.
- **Title** in "Add a catchy title"; **description** in the box under it.
  Click the title through `find("Add a catchy title")` and its ref, not by
  coordinates (a coordinate click missed it on 2026-11-25). Read
  `document.activeElement` before typing each: a click that missed
  sends the description into the title. After a navigation, take a
  screenshot before clicking by coordinates. Type the description once,
  then read the box from the page (a screenshot can lag) before typing
  more. Retyping doubles it.
- **Hashtags**: type each one and pick TikTok's exact-match suggestion so it
  becomes a real tag. The suggestions are `.hashtag-suggestion-item`
  elements: pick the one whose first line is exactly the tag and fire
  mousedown/mouseup/click on it, then check each tag sits inside a
  `[class*="mention"]` span. Wait about two seconds after typing a tag
  before picking, or the list still shows the last tag's matches. Some
  tags never match (`#gamingtips`, `#underratedgames`, `#videogames`,
  `#eldenringtips`); use the nearest real tag and change the post file to
  match. A tag with no match stays as plain text and the next tag runs into
  it: put the caret after it with a Selection range and press Backspace
  over it before typing on. Since December 2026 a tag ending in a digit
  (`#kcd2`, `#kingdomcomedeliverance2`, `#nintendoswitch2`) gets an empty
  list; type the prefix without the digit and pick from what it lists
  (`#kingdomcome2` was there) or use the nearest tag. An empty list can
  also be a hiccup: Backspace over the tag, add the others, and retry it
  last.
- **Sound**: Add sound under the description, search, then the row's
  **Use**. Neither kind of click always takes: on 2026-11-25 the scripted
  `.click()` failed and a real click worked for one post, and the reverse
  happened for the next. After either, wait five seconds and read `_sound()`
  (the screenshot lags and can still show the picker open): if it still
  says "Add sound", try the other kind of click. Pick the
  original artist's version where there is one (another arrangement by the
  same composer counts), the closest cover of the game track where there
  isn't. You can't hear audio, so Callum chooses: open the picker on your
  search, list the rows with your recommendation first, and ask him to
  preview them (each row has a play button) before you click Use. Leave out
  rows named after late bosses (Morgott, Gael, Friede): a track name is a
  spoiler too. If a row's Use won't apply, search the track's exact name and
  use that row (Silver For Monsters, 2026-11-19).
- **Schedule** at the post's `time`, on its day. Since December 2026 the
  form has a date dropdown ("8 Dec 2026"), a time dropdown and a time-zone
  field that should read "(GMT+2) Local Time", which is Estonian time in
  winter. `_when` picks the Schedule radio, opens the date
  (`.schedule-picker .Picker__trigger`), clicks the day in the calendar,
  then opens the time and clicks the hour and minute (`.TimePicker__item`
  buttons, which now take a plain click). It returns the two values; check
  they read right before going on. Its next-month arrow and its choice
  between a day's two cells (the calendar greys in days from the months
  either side) haven't been needed yet, so watch them the first time.
- **Check the button still reads Schedule** with `_check()` before pressing
  it: a stray click can flip the post to Now, and the button to Post.
- **Disclose post content** stays off (Callum's decision, 2026-10-17).
- **Press Schedule yourself** once everything checks out, then wait for
  the page to move to the post list on its own. **Never reload or navigate
  away first**: a reload ten seconds after Schedule lost a post on
  2026-10-30. Confirm it in the post list (`/tiktokstudio/content`; the
  list it lands on can lag, so if the post is missing, reload it then, never
  schedule again),
  **including the description**: on 2026-10-30 a post scheduled with a
  correct-looking box arrived as "No description", and **scheduled posts
  can't be edited**, so the only fix is for Callum to delete it and for
  you to redo it. Check the row's text right after every Schedule, note it in `POSTS.md`
  (`— scheduled 2026-11-02 20:33`) and only then open the next upload.
  Never press **Post**, which publishes now.
- A click that misses can open a photo's preview. Click the dark overlay to
  close it, not Replace or Delete.
- **Deleting** a live post is Callum's to do, never yours. To take a live
  post down, set it to Private from the row's Privacy dropdown only when he
  asks. A post that's only scheduled can't be edited, so changing its
  sound or copy means unscheduling it: when he asks, open the row's ⋯
  (the `button` after its Privacy button), check the menu opened inside
  that row, Delete, and confirm. It goes to Recently deleted for 30 days
  and the files are local; then post it again as new.
