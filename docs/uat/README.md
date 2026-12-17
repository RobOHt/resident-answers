# Acceptance test on the live site

Run on 17 December 2026 between 9:15 and 9:35 AM (Sterling Heights time) against https://roboht.github.io/resident-answers/, in a Chromium browser at 1280 by 900 and at a Pixel 7 size (412 by 915), with no developer tools or local server involved. Every flow passed in the end; the problems the run found were fixed, deployed and checked again before the screenshots were taken.

| # | Flow | What was checked | Result | Screenshot |
| --- | --- | --- | --- | --- |
| 1 | Open the page | Loads with no console errors; the Data panel shows when notices, the holiday list and the collection districts were last checked | Pass | [01-home.png](01-home.png) |
| 2 | "Is City Hall open tomorrow?" on 17 December | Friday 18 December, open 8:30 a.m. to 5 p.m., quoting the city's "Normal operations ... will resume on Friday, Dec. 18" | Pass | [02-city-hall-tomorrow-live.png](02-city-hall-tomorrow-live.png) |
| 3 | Trash day at 40555 Utica Road and Christmas | Wednesday route; Christmas 2026 delays only Friday routes, so it stays on Wednesday 23 December; sources show when the district map was copied | Pass | [03-trash-christmas.png](03-trash-christmas.png) |
| 4 | Deck distance at 40555 Utica Road | 20 feet (R-60 rear yard 35 feet less the 15 feet Section 28.10.C allows); the five conditions fold open; permit packet linked | Pass | [04-deck-distance.png](04-deck-distance.png) |
| 5 | Replay of 16 December, 7:07 PM | City Hall closed on Thursday 17 December, quoting the pop-up notice that askSterling missed five minutes earlier; banner says what is replayed | Pass | [05-replay-city-hall-closed.png](05-replay-city-hall-closed.png) |
| 6 | Arabic | The language button switches the page to Arabic and right to left; an Arabic trash question gets an Arabic answer | Pass | [06-arabic-trash.png](06-arabic-trash.png) |
| 7 | A question that needs an address | "What day is my trash picked up?" asks which address, highlights the address box and puts the cursor in it | Pass | [07-asks-for-address.png](07-asks-for-address.png) |
| 8 | Typing the address, then the tool trace | Typing 40555 Utica Road and pressing Enter answers the same question; "How this was answered" shows the read-only tool call and its data | Pass | [08-address-box-and-tool-trace.png](08-address-box-and-tool-trace.png) |
| 9 | "Is the library open this weekend?" from a shared link | The link answers on load; Saturday 9:30 a.m. to 5 p.m. and Sunday 1 to 5 p.m., two tool calls | Pass | [09-weekend-two-days.png](09-weekend-two-days.png) |
| 10 | Phone size, Community Center on 17 December (replay) | No sideways scrolling; "Only in the evening", opening at 5 p.m. until 10 p.m., both notice sentences quoted | Pass | [10-mobile-community-center-evening.png](10-mobile-community-center-evening.png) |
| 11 | The three "Try it as of 16 Dec" buttons and "Back to today" | Each asks its question at the replay moment; Back to today asks again with today's data | Pass | (checked by script) |
| 12 | Other questions | A fence permit (yes, $46 or $134), zoning at 40250 Dodge Park Road (R-60 with yards), "Who is the mayor?" (says what the demo answers), "is the comunity center open tomorow" (typos read correctly) | Pass | (checked by script) |

## What the run found and fixed
- Asked about "this week" on a Thursday, the trash answer gave the Wednesday that had already passed as the next pickup. It now says this week's pickup has passed and gives the next one.
- Sources collected by hand showed an invented time ("checked Dec 16, 7:00 AM"). They now show only the day.
- The collection district source showed a UTC date next to a local time. It now reads "saved copy of the city's map" with the local time it was copied.
- The Library's published address, 40255 Dodge Park Road, has no parcel of its own. A house number that is not in the parcel records now gets the two closest numbers on the same street (40100 and 40250).
- An Arabic zoning question without the article ("ما هو تصنيف ...") was not recognised, and Arabic feet did not agree with the number ("5 قدمًا"). Both fixed, with tests.
- "This weekend" was not read as a date, so the answer covered today. Weekends now mean the coming Saturday and Sunday, and a question that names several dates gets each one.
- When the pop-up and the calendar said nearly the same sentence, both were quoted. Near copies are now quoted once, under the notice each came from.
- In replay mode, live parcel lookups were stamped with the replay time. They now carry the real time, and the replay banner says that only the notices are from that moment.
