# Tests

Playwright scripts, each by itself; every line says `OK` or `BAD`. They were written while the site was being made, so they are short and dense rather than tidy.

```
pip install playwright && playwright install chromium
python3 -m http.server 8765            # in the site's folder
python3 tests/smoke.py                 # before every push: the main pages open without an error
python3 tests/saving_asleep.py         # any of them can be given another address: … http://localhost:8790/
```

| | |
|---|---|
| `smoke.py` | the main pages of the site open, in Scroll and in Pages, with no error |
| `saving_asleep.py` | the browser's store goes to sleep in the middle of writing, and the page is killed: nothing may be lost, and no pop-up. Also two windows, a slow store, no file system |
| `saving_stale.py` | an older copy of a dvar Torah never takes the place of a newer one, whatever their times: a phone with the words of two days ago, its own links coming to them, a word written in them before it has heard of the new ones; much taken out on purpose stays out; the iPad's versions put back on the phone; the longest list in the larger store and the iPad refusing it: nothing is said to be lost (`saving_asleep_parts.py`: how the store is cut off) |
| `saving_bar.py` | the other side of it: when what is written really isn't kept anywhere (the store silent, refusing or full, with no file or with one that stops), in a dvar Torah and on a page of Tanach, it must say so within some ten seconds |
| `saving_place.py` | the page opened again by itself: the same line, the cursor in it |
| `saving_stopped.py` | the page stopped for six seconds in the middle of a save: no false alarm |
| `saving_account.py`, `saving_windows.py`, `saving_random.py` | the account (`account.py` stands in for it), two devices, two windows, a store that goes back, requests never answered; and all of it at random (`saving_random.py <address> <seed>`) |
| `saving_devices.py` | two devices open at once: what one writes is seen on the open page of the other within half a minute, and how many documents the account is asked for (50,000 a day are free); the day's share used up; a device that still has an older version of the site |
| `new_version.py` | a newer version of the site is opened by itself when nothing is disturbed by it, in the same place; else offered |
| `links_hebrew.py` | which dapim named in Hebrew are linked, and which words aren't |
| `replace.py`, `tags.py` | Replace, and the tags, in the editor |
| `undoing.py` | Replace whatever stands round a word; one word undone, or all the words like it: back to English letters, links, what is to be linked |
| `places.py` | the Talmud and the Mishnah as tags: every spelling of the masechtot, the dropdowns, the filters, on the daf itself |
| `pop_ups.py` | Replace and Transliterations say what is in the dictionary already; what is to be linked can be left as it is |
| `lists.py` | lists on a phone, in Hebrew and English: the number of every line on the page, its words beside it |
| `looks.py` | every kind of page, on an iPad's width and a phone's, as it looks in two versions of the site: run it after any change to `styles.css` |
| `copying.py` | what is copied, and where it says it is from |
| `scrolling.py`, `scrolling_up.py` | a sefer in Scroll, up and down, with `scrollTo` made deaf while in motion as on an iPad |

**Run the saving tests before changing anything in how things are kept** (the top of `app.js`, `store`, `cloudSync`, the editor's `autoSave`).

What they can't show: a real iPad, and the real account.
