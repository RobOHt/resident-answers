# Resident Answers for Sterling Heights

Answers to the questions residents actually ask a city website, checked against the city's own notices for the date asked about and the city's own maps for the resident's parcel, with the source of every fact. The same seven tools also run as an MCP server, so any assistant can use them.

**Live:** https://roboht.github.io/resident-answers/
**Replay of 16 December 2026 at 7:07 PM:** https://roboht.github.io/resident-answers/?replay=2026-12-16&q=Is+City+Hall+open+tomorrow%3F

Independent demo by Robin Zhong. Not affiliated with the City of Sterling Heights or GovAI. Check anything important with the city.

![The replay of 16 December 2026 at 7:07 PM, answering that City Hall is closed on 17 December and quoting the city's notice](docs/uat/05-replay-city-hall-closed.png)

## Why I built it

On 16 December 2026 I asked askSterling, the resident assistant on sterlingheights.gov, three questions a resident might ask. The answers were on the city's own site and maps, and the assistant missed all three.

| Question | What the assistant said | What the city's own data said |
| --- | --- | --- |
| Is City Hall open tomorrow, Thursday 17 December? (7:02 PM) | "Yes. City Hall is normally open on Thursdays from 8:30 a.m. to 5 p.m. The indexed City website content does not show a closure for Thursday, December 17." | A pop-up on the same page said "City buildings will be closed on Thursday, Dec. 17 for a staff in-service day." It loads from the site's notice API, not from the page HTML. |
| What day is trash picked up at 40555 Utica Road, and does Christmas change it? | "I could not verify the regular pickup day for 40555 Utica Road", then a 2024 example in which Wednesday moves to Thursday. | The city's collection map gives every address its day, and the 2026/27 delay list says "Christmas Day, Friday, Dec. 25, 2026, one day delay Friday only". |
| Do I need a permit for a deck, and how close to the property line can it be? | "I could not verify ... whether a building permit is required", and the distance "depends on your zoning district and lot". Its Section 28.10 link opened Article 32 of the code. | The Permit Applications page links a Deck Permit Packet, and the parcel layer gives every parcel's zoning district, which with Section 3.04 and Section 28.10.C gives the distance. |

The pattern is the same in each case. A search over indexed page text has no idea which date a question is about, cannot see a notice that arrives through an API, and cannot look up a parcel. So this demo answers by calling tools that read the city's live notices, its GIS layers and its ordinance, and shows every source with the time it was read.

## What it does

- **Is a city building open on a date.** City Hall, the DPW, the Library, the Community Center, the Senior Center, the Nature Center, the Butterfly Conservatory, the 41-A District Court and the Athletic Hub, with regular and seasonal hours, the city's 46 holiday closures through 2027, and whatever notices are live. It never says "open" unless the notices for that date were actually read, and it says how old they are.
- **What the city has announced** for a date, from the homepage pop-up, the Alert Center, News Flash and the city calendar's "City Buildings Closed" events.
- **Trash day for an address** and what this year's holiday delays do to it, from the city's collection districts and its 2026/27 delay list.
- **Zoning for an address,** from the zoning map, which the city edited more recently than the parcel records. Disagreements and overlay areas are shown as warnings.
- **How close a deck can be to the rear lot line,** from the district's rear yard (Section 3.04) less the 15 feet Section 28.10.C allows, with the section's conditions, the district's exceptions and the permit packet.
- **Whether a project needs a permit** (deck, fence, shed, pool, driveway, roof), with fees and documents.
- **English and Arabic.** Sterling Heights has a large Arabic speaking community, and askSterling offers Arabic too. The parser reads Modern Standard Arabic plus common Iraqi and Levantine forms ("باچر", "مسكر", "شنو الزوننغ"), and the page switches to right to left.
- **Every answer shows its work:** quoted city text, documents, sources with the time each was read, warnings, and a trace of the read-only tool calls with the data they returned.
- **Replay.** `?replay=2026-12-16` answers with the notices saved at 7:07 PM that evening, five minutes after askSterling said City Hall would be open.

## How it works

```
City website and maps                Refresh job (every 15 minutes)        Static site and MCP server
---------------------                ------------------------------        ---------------------------
Homepage pop-up API (no CORS)  --->  notices.json   (pop-up, alerts,  --->  Browser: parse the question,
Alert Center and News Flash RSS      news, calendar closures)               call the tools, compose the
City calendar iCal and events        refuse.json    (delay list)            answer with its sources
Refuse Collection page               trash-districts.json (polygons)
Trash_Collection map layer           streets.json   (1,675 names)           MCP server: the same seven
                                                                            tools for any assistant
Parcel layer and zoning map  ------------------ read live by the tools (CORS allowed) ------------------
Ordinance, permit packets, hours ----> collected by hand on 16 December, every value quoted with its link
```

- **No server of its own.** The city's notice endpoints send no CORS headers, so a scheduled job on my always-on laptop reads them every 15 minutes and republishes the site to GitHub Pages. The parcel layer and the zoning map allow cross-origin reads, so the browser queries them live, asking only for address and zoning fields and never for owner names.
- **The city's map server is often down.** The Trash_Collection layer answered in the afternoon of 16 December and returned HTTP 500 from that evening on, apart from a few minutes at 8:42 PM, when the refresh job caught it and saved the five pickup-day districts; the answers label that copy with when it was made, and if no copy exists they say the map is down instead of guessing, while still giving the year's holiday rule for every route.
- **Question understanding is deterministic.** A small parser reads dates (relative words, weekdays, weekends, holidays, ordinal days, US and Arabic day-first formats), building names, addresses against the city's street list, and the kind of question, with typo correction. Questions about whether a building is open have one right answer, so they should come from code that can be tested exhaustively; a language model can sit in front of the same tools, as the MCP run below shows.
- **Code layout:** `src/core` holds the tools, `src/nlu` the parser, `src/answer` the answer composer, `src/refresh` the data jobs, `mcp/` the MCP server, `web/` the page (React and Vite), `eval/` and `tests/` the checks.

## The same tools over MCP

```
git clone https://github.com/RobOHt/resident-answers && cd resident-answers && npm install
claude mcp add resident-answers -- npx tsx mcp/server.ts
```

Seven tools: `find_address`, `city_notices`, `facility_status`, `trash_pickup`, `zoning_lookup`, `deck_rules` and `permit_requirements`. Every one only reads public data and is annotated `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, so a host that auto-approves read-only tools can call them without asking anyone, which matters on a public website where the visitor cannot approve tool calls. [docs/agent-run.md](docs/agent-run.md) is a recorded run in which a general agent, given only these tools, answers the askSterling questions at the 7:07 PM moment correctly, citing the city's sources.

## How it was tested

- **71 unit tests** (`npm test`) cover dates, notice reading, holiday delays, addresses, the zoning map, the answers themselves and the MCP server.
- **An evaluation** (`npm run eval`, report in [docs/eval/report.md](docs/eval/report.md)) with expected answers written by hand from the city's documents before the code ran:

| Part | Result |
| --- | --- |
| The askSterling questions, replayed at 7:07 PM on 16 December | 7 / 7 |
| Question understanding, hand-written English and Arabic set | 46 / 46 |
| Pickup dates for every route in every holiday week of the 2026/27 list | 30 / 30 |
| Facility status on the days around the 17 December closure | 17 / 17 |
| Deck distance for a sample parcel in each residential district (live) | 7 / 7 |
| Parcel record zoning that matches the zoning map, live sample of 120 parcels | 119 / 120 |
| Blind set 1, 80 questions written by an agent that never saw the parser, first run | 65 / 80 |
| Blind set 2, 60 more questions, first run after the fixes from set 1 | 51 / 60 |

  The first run on each blind set is the honest measure. The misses were then fixed with general rules (a date form, a dialect word), never by matching a test question, and both sets now pass in full, which shows only that nothing regressed.
- **Acceptance test on the live site** in a browser, at desktop and phone sizes: twelve flows, the problems they found, and the screenshots are in [docs/uat](docs/uat/README.md).

## Limits

- The parser knows the kinds of questions listed above. Anything else gets a short note saying what the demo answers, rather than a guess.
- Hours, holiday closures, the ordinance values and the permit rules were collected by hand from the city's pages on 16 December 2026, each with its link and a verbatim quote. The city's Facilities pages and department pages disagree on a few hours; the department pages are used. Section 33.05's summary table conflicts with Section 3.04 on the R-100 rear yard (40 against 35 feet), and the answer says so.
- The collection districts are a copy saved at 8:42 PM on 16 December, because the city's map server was down that evening and the next morning. The refresh job tries again twice a day.
- The refresh job runs on a laptop from 9 AM to midnight, so overnight the "checked" times show the gap honestly.
- The city publishes no holiday rule for recycling, so answers speak only of trash pickup.
- Arabic text was written for this demo and has not yet been reviewed by a native speaker. Ordinance conditions are quoted in English, as the city publishes them.

## Run it

```
npm install
npm run dev        # the page on http://localhost:5181
npm test           # unit tests
npm run eval       # the evaluation, which also queries the city's live layers
npm run refresh    # read the city's notices and schedules again
npm run mcp        # the MCP server on stdio
```

Data from the City of Sterling Heights website and its public map layers. MIT licence.
