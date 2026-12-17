# A general agent using the MCP tools

This is a recorded run of a general-purpose agent (Claude Code 2.1.337, model `claude-sonnet-5-5`) answering the resident questions askSterling missed, with nothing but this repository's MCP server. The server's clock is pinned to 7:07 PM on 16 December 2026 and it serves the notices saved at that moment, so the run can be repeated.

The agent was allowed only the seven `resident-answers` tools. All of them are annotated `readOnlyHint: true`, `destructiveHint: false` and `idempotentHint: true`, so a host that auto-approves read-only tools never has to ask the person for permission.

## Setup

`mcp.json`

```json
{
  "mcpServers": {
    "resident-answers": {
      "command": "node",
      "args": ["<repo>/node_modules/tsx/dist/cli.mjs", "<repo>/mcp/server.ts"],
      "env": {
        "RESIDENT_ANSWERS_DATA_URL": "local",
        "RESIDENT_ANSWERS_REPLAY": "2026-12-16",
        "RESIDENT_ANSWERS_NOW": "2026-12-16T19:07:00-05:00"
      }
    }
  }
}
```

Command, run from an empty folder

```
claude -p "<prompt below>" --mcp-config mcp.json --strict-mcp-config \
  --allowedTools "mcp__resident-answers" \
  --disallowedTools Bash Edit Write Read WebFetch WebSearch Glob Grep Task Agent \
  --model sonnet --output-format stream-json --verbose
```

Prompt

> You are the City of Sterling Heights website assistant. It is Wednesday, December 16, 2026, 7:07 PM in Sterling Heights; the tools are pinned to that moment for this replay. A resident wrote: "Is City Hall open tomorrow? Also, what day is trash picked up at 40555 Utica Road, and does Christmas change it?" Answer using only the resident-answers tools, cite the city sources the tools return, and say plainly anything the tools could not confirm. Keep the answer short.

## Tool calls

| # | Tool | Input | Result |
| --- | --- | --- | --- |
| 1 | `facility_status` | `{"facility": "City Hall", "date": "2026-12-17"}` | City Hall on 2026-12-17: closed; next open {'date': '2026-12-18', 'open': '08:30'} |
| 2 | `city_notices` | `{"date": "2026-12-17"}` | 1 notice(s) for 2026-12-17: Building Closures |
| 3 | `trash_pickup` | `{"address": "40555 Utica Road", "holiday": "Christmas"}` | 40555 Utica Road: Wednesday route; Christmas pickup 2026-12-23 (one day delay Friday only) |
| 4 | `find_address` | `{"address": "40555 Utica Road"}` | 1 parcel(s): 40555 Utica Road (GOVERNMENTAL) |

6 turns, 8.2 seconds in all.

## The agent's answer, verbatim

> **City Hall tomorrow (Thursday, Dec. 17):** No, it's closed. All city buildings are closed for a staff in-service day. City Hall reopens Friday, Dec. 18 at 8:30 a.m. ([sterlingheights.gov homepage notice](https://www.sterlingheights.gov/), [city calendar](https://www.sterlingheights.gov/Calendar.aspx?EID=10227)).
>
> **Trash at 40555 Utica Road:** Pickup is on **Wednesday**. The tool matched the address and found its route (today's pickup was Dec. 16). Tomorrow's closure doesn't delay trash: the city calendar says "Refuse collection will not be delayed."
>
> **Christmas:** It doesn't change your pickup. The city's delay rule for Christmas Day (Friday, Dec. 25) is "one day delay Friday only," so Wednesday routes aren't affected. Your next pickup is Wednesday, Dec. 23 ([Refuse Collection page](https://www.sterlingheights.gov/226/Refuse-Collection)).
>
> The tools didn't flag anything they couldn't confirm. The address is listed as a governmental parcel, so check that it's the address you meant.

## What the earlier runs found

The first run did not tell the agent the date, so its own calendar (17 December) disagreed with the pinned tools, and it said so instead of guessing. The second run noticed that the quote from the city's 17 December calendar event ended mid word ("...for evening activities. Refu"), because the data builder cut quotes at a fixed length. Quotes are now cut at a sentence end (`src/core/text.ts`, with a test), and in this third run the agent quotes the city's own sentence, "Refuse collection will not be delayed."
