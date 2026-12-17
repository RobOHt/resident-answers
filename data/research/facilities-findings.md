# Sterling Heights facilities, closures, refuse rules and feeds

I gathered everything below on Wednesday, Dec. 16, 2026, between 7:12 and 7:45 p.m. EST. I fetched the city pages with curl using a Chrome user agent and read the library events site in the T3 browser. Every value comes from the linked primary source, and text in quotation marks is copied word for word, including the city's own dashes. A cell written as "City Hall | Monday - Friday…" reproduces a row of the source table. The same facts in machine readable form are in `facilities-findings.json` in this folder.

## Answers to the demo's two example questions

**Is City Hall open tomorrow, Thursday, Dec. 17, 2026?** It is not. [Calendar event EID 10227](https://www.sterlingheights.gov/Calendar.aspx?EID=10227) says "City buildings will be closed on Thursday, Dec. 17 for an in-service day. City buildings include City Hall, DPW, Library, 41A District Court, Community Center, Senior Center, Nature Center and Butterfly Conservatory. Community Center and Senior Center will open at 5 p.m. for evening activities. Refuse collection will not be delayed." The site's popup notice adds the Athletic Hub, saying "The Community Center, Senior Center and Athletic Hub will open for evening activities at 5 p.m. Normal operations for all other city buildings will resume on Friday, Dec. 18."

**Does Christmas change my trash day?** It changes only for Friday households. [Refuse Collection](https://www.sterlingheights.gov/226/Refuse-Collection) lists "Christmas Day - Friday, Dec. 25, 2026, one day delay Friday only", and [calendar event EID 10045](https://www.sterlingheights.gov/Calendar.aspx?EID=10045) says "Please note, refuse collection will be delayed one day on Friday only." Friday routes are therefore collected on Saturday, Dec. 26, and Monday through Thursday routes keep their usual day. New Year's Day (Friday, Jan. 1, 2027) works the same way.

## 1. Regular hours

The footer link "Hours of Operation" opens [/2170/Hours-of-Operation](https://www.sterlingheights.gov/2170/Hours-of-Operation). Each department's own page usually adds detail such as summer hours, so I used those pages as the main source and the summary page as a check.

| Facility | Address and phone | Hours | Source and verbatim quote |
|---|---|---|---|
| **City Hall** (Treasury, Clerk, Building, Assessing and Community Relations work here) | 40555 Utica Road, Sterling Heights, MI 48313, phone 586-446-2489 | Monday to Friday, 8:30 a.m. to 5 p.m. | [/2170](https://www.sterlingheights.gov/2170/Hours-of-Operation) says "City Hall \| Monday - Friday, 8:30 a.m. - 5 p.m.", the site footer says "40555 Utica Road / Sterling Heights, MI 48313 / Phone: 586-446-2489", and the [Facilities module](https://www.sterlingheights.gov/Facilities/Facility/Details/City-Hall-25) says "Monday - Friday 8:30 a.m. - 5:00 p.m." |
| **Department of Public Works** | 7200 18 Mile Rd., Sterling Heights, MI 48314, phone 586-446-2440, after hours emergency 586-469-5151 | Monday to Friday, 7 a.m. to 3:30 p.m. | [/189](https://www.sterlingheights.gov/189/Public-Works) says "Location: 7200 18 Mile Rd., Sterling Heights, MI 48314 Hours: Monday - Friday, 7 a.m. - 3:30 p.m." |
| **Public Library** | 40255 Dodge Park Road, Sterling Heights, MI 48313, phone 586-446-2665 | Monday to Thursday 8:30 a.m. to 8 p.m., Friday 1 to 5 p.m., Saturday 9:30 a.m. to 5 p.m., and Sunday 1 to 5 p.m. from Labor Day to Memorial Day, with Sundays closed in summer | [/1433](https://www.sterlingheights.gov/1433/Hours-Location) says "Monday through Thursday 8:30 a.m. - 8 p.m. Friday 1 - 5 p.m. Saturday 9:30 a.m. - 5 p.m. Sunday 1 - 5 p.m. (Labor Day through Memorial Day) Closed (June - Aug.)", and [/642](https://www.sterlingheights.gov/642/Contact) gives "General Information \| 586-446-2665" |
| Library bookstore, "Used, but Sterling" | inside the library | Monday, Tuesday and Thursday 10 a.m. to 7 p.m., Wednesday and Saturday 10 a.m. to 4 p.m., closed Friday and Sunday | [/1433](https://www.sterlingheights.gov/1433/Hours-Location) says "Bookstore Hours Monday 10 a.m. - 7 p.m. Tuesday 10 a.m. - 7 p.m. Wednesday 10 a.m. - 4 p.m. Thursday 10 a.m. - 7 p.m. Friday Closed Saturday 10 a.m. - 4 p.m. Sunday Closed" |
| **Community Center**, which also holds the Parks and Recreation office | 40250 Dodge Park Rd., Sterling Heights, MI 48313, phone 586-446-2700 | The office is open Monday to Friday 9 a.m. to 5 p.m. From Labor Day to Memorial Day the building is open Monday to Friday 9 a.m. to 10 p.m., Saturday 9 a.m. to 8 p.m. and Sunday noon to 6 p.m., and from Memorial Day to Labor Day it is open Monday to Wednesday and Friday to Saturday 9 a.m. to 8 p.m., Thursday 9 a.m. to 5 p.m., and closed Sunday | [/1736](https://www.sterlingheights.gov/1736/Community-Center) says "Business Office Hours Monday - Friday 9 a.m. - 5 p.m. Building Hours Labor Day to Memorial Day (Fall/Winter Hours) Monday - Friday: 9 a.m. - 10 p.m. Saturday: 9 a.m. - 8 p.m. Sunday: Noon - 6 p.m. Memorial Day to Labor Day (Summer Hours) Monday - Wednesday and Friday - Saturday: 9 a.m. to 8 p.m. Thursday: 9 a.m. to 5 p.m. Sunday: Closed" |
| **Senior Center** | 40200 Utica Rd., Sterling Heights, MI 48313, phone 586-446-2750 | The office is open Monday to Friday 9 a.m. to 5 p.m. From Labor Day to Memorial Day the building is open Monday to Thursday 9 a.m. to 9 p.m. and Friday to Saturday 9 a.m. to 5 p.m., and from Memorial Day to Labor Day it is open Monday to Wednesday 9 a.m. to 8 p.m. and Thursday to Saturday 9 a.m. to 5 p.m., closed Sunday in both seasons | [/2180](https://www.sterlingheights.gov/2180/Senior-Center) says "Labor Day to Memorial Day (Fall/Winter Hours) Monday – Thursday : 9 a.m. to 9 p.m. Friday - Saturday: 9 a.m. to 5 p.m. Sunday: Closed Memorial Day to Labor Day (Summer Hours) Monday – Wednesday: 9 a.m. to 8 p.m. Thursday – Saturday: 9 a.m. to 5 p.m. Sunday: Closed" |
| **Nature Center** | 42700 Utica Rd., Sterling Heights, MI 48314, phone 586-446-2710 | From Labor Day to Memorial Day 2027 it is closed Sunday and Monday and open Tuesday, Thursday and Friday noon to 5 p.m., Wednesday 1 to 8 p.m. and Saturday 10 a.m. to 5 p.m., and no summer hours are published | [/302](https://www.sterlingheights.gov/302/Nature-Center) says "Showroom Visitor Hours (Labor Day to Memorial Day 2027) Sunday and Monday: Closed Tuesday, Thursday and Friday: Noon – 5 p.m. Wednesday: 1 – 8 p.m. Saturday: 10 a.m. – 5 p.m." |
| **Butterfly Conservatory**, the "Conservatory" in closure notices | James C. Nelson Park, 2775 15 Mile Rd., Sterling Heights, MI 48310, Parks and Recreation 586-446-2700, weather hotline 586-446-2693 | From Memorial Day to Labor Day it opens Tuesday to Friday 1 to 6:30 p.m. and weekends 10 a.m. to 3 p.m., and from Labor Day through October it opens Friday 1 to 6:30 p.m. and weekends 10 a.m. to 3 p.m., with a season of May to October, so it is closed now | [/2328](https://www.sterlingheights.gov/2328/Community-Garden-at-Nelson-Park) says "Conservatory Memorial Day - Labor Day Tuesday - Friday: 1 - 6:30 p.m. Saturday and Sunday: 10 a.m. - 3 p.m. Labor Day - October Friday: 1 - 6:30 p.m. Saturday and Sunday: 10 a.m. – 3 p.m", and [/2381](https://www.sterlingheights.gov/2381/Community-Garden-Welcome-Sign) says "Butterfly Conservatory Hours May – October For current hours, please contact Sterling Heights Parks and Recreation." |
| Community Garden at Nelson Park | same park | May to September 7 a.m. to 10 p.m., October 7 a.m. to 8 p.m., closed November to April | [/2381](https://www.sterlingheights.gov/2381/Community-Garden-Welcome-Sign) says "Community Garden Hours 7 a.m. – 10 p.m. (May – September) 7 a.m. – 8 p.m. (October) Closed (November – April)" |
| **Athletic Hub** | 35630 Van Dyke Ave., Sterling Heights, MI 48312, phone 586-446-2730 | From Labor Day to Memorial Day it opens Monday to Saturday 9 a.m. to 9 p.m. and Sunday 11 a.m. to 6 p.m., and from Memorial Day to Labor Day it opens Monday to Wednesday and Friday 9 a.m. to 7 p.m. and Thursday and Saturday 9 a.m. to 5 p.m., closed Sunday | [/2502](https://www.sterlingheights.gov/2502/Athletic-Hub) says "Labor Day to Memorial Day (Fall/Winter Hours) Monday - Saturday: 9 a.m. - 9 p.m. Sunday: 11 a.m. - 6 p.m. Memorial Day to Labor Day (Summer Hours) Monday - Wednesday and Friday: 9 a.m. - 7 p.m. Thursday & Saturday: 9 a.m. - 5 p.m. Sunday: Closed" |
| Police Department office | 40333 Dodge Park Rd., Sterling Heights, MI 48313, front desk 586-446-2801, non emergency dispatch 586-446-2800 | Monday to Friday, 8:30 a.m. to 5 p.m. | [/466](https://www.sterlingheights.gov/466/Police-Department) says "Office Hours: Monday - Friday, 8:30 a.m. - 5 p.m." |
| Fire Department headquarters (Station 5) | 41625 Ryan Rd., Sterling Heights, MI 48314, phone 586-446-2950 | Monday to Friday, 8 a.m. to 4:30 p.m. | [/451](https://www.sterlingheights.gov/451/Fire-Department) says "Hours: Monday - Friday, 8 a.m. - 4:30 p.m." |
| 41-A District Court | 40111 Dodge Park Rd., Sterling Heights, MI 48313, phone 586-446-2500 | The lobby is open Monday to Friday 8:30 a.m. to noon and 1 to 4 p.m., and the phones are answered until 4:30 p.m. | [/421](https://www.sterlingheights.gov/421/41-A-District-Court) says "The 41-A District Court is open to the public Monday - Friday except federal holidays. Lobby Hours: 8:30 a.m. to 12:00 p.m., and 1:00 p.m. to 4:00 p.m. Telephone Hours: 8:30 a.m. to 12:00 p.m., and 1:00 p.m. to 4:30 p.m. Closed daily during 12 - 1 p.m. lunch hour." |
| Dodge Park Ice Rink, open for the season since Dec. 1 | Dodge Park, 40620 Utica Road, Sterling Heights, MI 48313, hotline 586-446-2711 | Monday to Thursday noon to 9 p.m., Friday noon to 10 p.m., Saturday 11 a.m. to 10 p.m. and Sunday 11 a.m. to 8 p.m., with holiday hours of 11 a.m. to 3 p.m. on Dec. 24 and Dec. 31, closed Dec. 25 and Jan. 1, and 11 a.m. to 5 p.m. on Feb. 14 | [/1650](https://www.sterlingheights.gov/1650/Dodge-Park-Ice-Rink) says "Monday through Thursday: 12 – 9 p.m. Friday: 12 - 10 p.m. Saturday: 11 a.m. - 10 p.m. Sunday: 11 a.m. - 8 p.m. Holiday Hours Dec. 24: 11 a.m. - 3 p.m. Dec. 25: Closed Dec. 31: 11 a.m. - 3 p.m. Jan. 1: Closed Feb. 14: 11 a.m. - 5 p.m." |
| Upton House Museum | 40433 Dodge Park Road, Sterling Heights, MI 48313, phone 586-446-2495 | tours on Wednesdays from 1 to 4 p.m. | [/789](https://www.sterlingheights.gov/789/Upton-House-Museum) says "Library staff will be at the Upton House Museum every Wednesday from 1 to 4 p.m. for tours." |
| City parks | various addresses | 7 a.m. to 10 p.m. from April through September and 7 a.m. to 8 p.m. from October through March | the [Facilities module](https://www.sterlingheights.gov/Facilities/Facility/Details/11) says "Parks are open 7 a.m. to 10 p.m. April through September. Parks are open 7 a.m. to 8 p.m. October through March." |

None of the counters inside City Hall publishes hours of its own, so the only contact details are the phone numbers on each department page. The City Clerk ([/452](https://www.sterlingheights.gov/452/City-Clerk)) is at 586-446-2420 and cityclerk@sterlingheights.gov, and passports are handled by appointment through the booking link on the [Passports page](https://www.sterlingheights.gov/1984/Passports). Treasury ([/399](https://www.sterlingheights.gov/399/Treasury)) is at 586-446-2780 and Water and Sewer Billing at 586-446-2320. Building ([/150](https://www.sterlingheights.gov/150/Building)) is at 586-446-2360 and bldg@sterlingheights.gov, and Assessing ([/240](https://www.sterlingheights.gov/240/Assessing)) is at 586-446-2340. Payment drop boxes stand "along the circular drive near the Police Department entrance and along the circular drive near the Utica entrance to City Hall" according to [/360](https://www.sterlingheights.gov/360/Property-Tax-Information).

The city's Facilities module (`/Facilities/Facility/Details/{id}`) disagrees with several department pages, as the table below shows, so this file follows the department pages and lists the module's values as conflicts.

| Facility | Facilities module says | Department page says |
|---|---|---|
| Senior Activity Center | "Monday - Friday 9 a.m. - 4:30 p.m." | office 9 a.m. to 5 p.m., building open until 9 p.m. |
| Police | "Monday - Friday 9 a.m. - 5 p.m." | 8:30 a.m. to 5 p.m. |
| Fire headquarters | 8:30 a.m. to 4:30 p.m. | 8 a.m. to 4:30 p.m. |
| 41-A District Court | 8:30 a.m. to 4:30 p.m. | the lobby closes at 4 p.m., and /2170 says "8:30 a.m. - 4 p.m. (closed 12-1 p.m. for lunch)" |
| Parks and Recreation office | "Closed daily from 1:00 - 2:00 p.m." | no lunch closure listed |
| Library | its grid shows "Sun Closed" while its text says "Sunday 1 - 5 p.m. (September - May)" | Sunday 1 to 5 p.m. from Labor Day to Memorial Day |

ZIP codes also vary by source, because the footer gives City Hall as 48313 while the calendar uses 48311 and the Facilities module uses 48311-8009, the DPW page gives 48314 while the module gives 48310, and the Nature Center page gives 48314 while the module and the calendar give 48313.

## 2. Holiday closures from December 2026 through December 2027

The city publishes no single holiday list page and instead posts every closure as a **"City Buildings Closed" event on the Main Calendar**. All sixteen of those events for this period are already in the [Main Calendar iCal feed](https://www.sterlingheights.gov/common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar), and each event page names the facilities and the effect on refuse collection. The library keeps its own longer list on [/1433](https://www.sterlingheights.gov/1433/Hours-Location) under "2026 Closures" and "2027 Closures".

| Date | Occasion | Facilities named in the event | Refuse, as the event states it | Event |
|---|---|---|---|---|
| Thursday, Dec. 17, 2026 | staff training day | City Hall, DPW, Library, 41A District Court, Community Center, Senior Center, Nature Center and Butterfly Conservatory, with the Community Center and Senior Center reopening at 5 p.m. (the popup also names the Athletic Hub, reopening at 5 p.m.) | "Refuse collection will not be delayed." | [10227](https://www.sterlingheights.gov/Calendar.aspx?EID=10227) |
| Thursday and Friday, Dec. 24 and 25, 2026 | Christmas | City Hall, Library, DPW, 41-A District Court, Community Center, Nature Center, Butterfly Conservatory and Senior Center | "Please note, refuse collection will be delayed one day on Friday only." | [10045](https://www.sterlingheights.gov/Calendar.aspx?EID=10045) and [10046](https://www.sterlingheights.gov/Calendar.aspx?EID=10046) |
| Thursday, Dec. 31, 2026 and Friday, Jan. 1, 2027 | New Year | City Hall, Library, DPW, 41-A District Court, Community Center, Nature Center and Senior Center, under "City buildings will be closed Dec. 31 and Jan. 1." | "Please note, refuse collection will be delayed one day on Friday only." | [10375](https://www.sterlingheights.gov/Calendar.aspx?EID=10375) and [10376](https://www.sterlingheights.gov/Calendar.aspx?EID=10376), which has no text |
| Monday, Jan. 18, 2027 | Martin Luther King Jr. Day | City Hall, DPW, 41-A District Court, Library, Community Center, Senior Center, Nature Center, Conservatory and Athletic Hub | "Refuse collection will not be delayed." | [11169](https://www.sterlingheights.gov/Calendar.aspx?EID=11169) |
| Monday, Feb. 15, 2027 | staff training day, which the Fifty Plus Post calls Presidents' Day | the same nine, with the Community Center, Senior Center and Athletic Hub reopening at 5 p.m. | not delayed | [11200](https://www.sterlingheights.gov/Calendar.aspx?EID=11200) |
| Friday, March 26, 2027 | Good Friday | the same nine | not delayed | [11202](https://www.sterlingheights.gov/Calendar.aspx?EID=11202) |
| Monday, May 31, 2027 | Memorial Day | the same nine | "Refuse collection will be delayed one day all week." | [11203](https://www.sterlingheights.gov/Calendar.aspx?EID=11203) |
| Monday, July 5, 2027 | Independence Day, observed | the same nine | "Refuse collection will be delayed one day all week.", which the table on /226 does not list | [11204](https://www.sterlingheights.gov/Calendar.aspx?EID=11204) |
| Monday, Sept. 6, 2027 | Labor Day, under "City offices will be closed" | the same nine | delayed one day all week | [11205](https://www.sterlingheights.gov/Calendar.aspx?EID=11205) |
| Monday, Oct. 11, 2027 | staff training day | the same nine, with the Community Center, Senior Center and Athletic Hub reopening at 5 p.m. | not delayed | [11201](https://www.sterlingheights.gov/Calendar.aspx?EID=11201) |
| Thursday, Nov. 11, 2027 | Veterans Day | the same nine | not delayed | [11206](https://www.sterlingheights.gov/Calendar.aspx?EID=11206) |
| Thursday and Friday, Nov. 25 and 26, 2027 | Thanksgiving, with "Normal operations will resume on Monday, Nov. 29." | the same nine | "Refuse collection will be delayed one day. Thursday collection will be picked up Friday, and Friday collection will be pick up on Saturday." | [11207](https://www.sterlingheights.gov/Calendar.aspx?EID=11207) and [11208](https://www.sterlingheights.gov/Calendar.aspx?EID=11208) |
| Thursday, Dec. 16, 2027 | staff training day | the same nine, with the Community Center, Senior Center and Athletic Hub reopening at 5 p.m. | not delayed | [11209](https://www.sterlingheights.gov/Calendar.aspx?EID=11209) |

"The same nine" is the list every 2027 event uses, namely City Hall, DPW, 41A District Court, Library, Community Center, Senior Center, Nature Center, Conservatory and Athletic Hub. As of today the calendar holds no citywide event for Christmas Eve and Christmas Day 2027 (Dec. 23 and 24) or for New Year's Eve 2027 (Dec. 30 and 31), and only the library's list covers those dates.

Two other notices fill gaps for the Parks and Recreation buildings and the Senior Center. [News Flash 2126](https://www.sterlingheights.gov/m/NewsFlash/Home/Detail/2126), posted Nov. 16, 2026, says "Sterling Heights Parks and Recreation offices and facilities will be closed Dec. 24-25 and Dec. 31-Jan. 1 for the holidays. The Dodge Park Ice Rink will be open from 11 a.m. to 3 p.m. Dec. 24 and 31 and closed Dec. 25 and Jan. 1.", and it is the only source covering the Athletic Hub on those days because the calendar events were written before the Hub opened. The Senior Center's [Fifty Plus Post for Winter 2027](https://www.sterlingheights.gov/DocumentCenter/View/22396/Winter-2027-Fifty-Plus-Post) lists "50+ Program & Building Closures December 5: Sterling Christmas December 17: Staﬀ In-service Day (until 5 p.m.) December 24 –25: Christmas Holiday December 31 – January 1: New Year Holiday January 18: Martin Luther King, Jr. Day February 15: Presidents’ Day (until 5 p.m.)".

The library closes on more days than the rest of the city, and [/1433](https://www.sterlingheights.gov/1433/Hours-Location) lists them word for word as follows.

- For 2026 it lists "Dec. 24-27 – Christmas Eve & Day", which adds Saturday Dec. 26 and Sunday Dec. 27, and "Dec. 31 - Jan. 3 –New Year’s Eve & Day", which adds Saturday Jan. 2 and Sunday Jan. 3.
- For 2027 it lists "March 26-28 – Easter", "May 9 – Mother's Day", "May 29-31 – Memorial Day Weekend", "July 3-5 – Fourth of July", "July 26-31 – Sterlingfest", "Sept. 4-6 – Labor Day Weekend", "Nov. 24 – Close at 5 p.m.", "Nov. 25-28 – Thanksgiving Weekend", "Dec. 23-26 – Christmas Eve and Christmas Day" and "Dec. 30-Jan. 2 – New Year's Eve and New Year's Day".
- Both years add "Closed Sundays between Memorial Day and Labor Day", and the library also repeats the citywide days of Dec. 17, Jan. 18, Feb. 15, Oct. 11, Nov. 11 and Dec. 16.

## 3. Refuse

### 3.1 The delay table, checked word for word

[/226](https://www.sterlingheights.gov/226/Refuse-Collection) carries the heading "2026/27 Refuse Collection Delays" and the five lines below, which match the parent agent's copy exactly.

- "Thanksgiving Day - Thursday, Nov. 26, 2026, one day delay Thursday & Friday only"
- "Christmas Day - Friday, Dec. 25, 2026, one day delay Friday only"
- "New Year's Day - Friday, Jan. 1, 2027, one day delay Friday only"
- "Memorial Day - Monday, May 31, 2027, one day delay all week"
- "Labor Day - Monday, Sept. 6, 2027, one day delay all week"

The table has **no Independence Day line**, even though calendar event 11204 says collection after Monday, July 5, 2027 is "delayed one day all week", and calendar event 11207 adds Thanksgiving 2027, when Thursday routes move to Friday and Friday routes move to Saturday. On the seven closure days without a delay (Dec. 17, Jan. 18, Feb. 15, March 26, Oct. 11, Nov. 11 and Dec. 16) each event says "Refuse collection will not be delayed." The hauler states its own rule on its [Sterling Heights page](https://www.prioritywaste.com/municipality/sterling-heights-mi/) as "We observe the following holidays: New Year’s Day Memorial Day Independence Day Labor Day Thanksgiving Day Christmas Day If your service day is on or after the holiday, that week, your service day will be delayed one day."

### 3.2 Set out and container rules

[/226](https://www.sterlingheights.gov/226/Refuse-Collection) gives these rules word for word.

- "Your curbside refuse is collected Monday through Friday."
- "Residents are reminded that no refuse or yard waste should be placed at curbside earlier than 1 p.m. the day before collection."
- "No items should be placed in the street."
- "All refuse must be out by 7 a.m. on your scheduled collection day. Even if the trucks usually come later in the day, schedules sometimes change. Remember, you can put everything out the night before."
- "Make sure the refuse and recycling cart lids are closed to avoid littering and rodent access."
- "Place carts at the curb with the lid opening facing toward the street."

The same page sets weight limits of 60 pounds for the 95 gallon trash cart, 100 pounds for the 95 gallon yard waste cart and 50 pounds for a 30 gallon heavy duty paper bag. [/229](https://www.sterlingheights.gov/229/Yard-Waste-Collection) adds "All containers must be removed from curbside no later than 10 hours following collection.", and [/219](https://www.sterlingheights.gov/219/Recycling) says "Please do not dispose of any recyclable items inside a plastic bag. All items should be deposited loosely into your recycle cart." For the holidays, [/1636](https://www.sterlingheights.gov/1636/Refuse-disposal-tips-for-odds-and-ends) says "For the week of Dec. 28, 2026 - Jan. 2, 2027, Priority Waste will collect bagged refuse placed outside of the cart to accommodate holiday refuse overflow. This applies to refuse only. All recycling material must still be placed in the cart, and bulk items will still be limited to five items."

### 3.3 Whether recycling and yard waste follow the delays

**Recycling is unknown but very likely follows the delays.** No city page says so, because the table and the calendar events speak only of "refuse collection". Priority Waste's rule speaks of "your service day", recycling is picked up on the same day as trash, and the 2024 recycling packet says "There will be no change to the current collection schedule." **Yard waste does follow them**, because the Yard Waste page says "Please view the Delayed Collection Schedule to see a delayed schedule due to observed holidays by Priority Waste." and links to the Priority Waste page.

### 3.4 Yard waste season, leaves, Christmas trees and bulk pickup

The 2026 yard waste season ran weekly from March 30 to Dec. 11. Priority Waste states "Compost Pickup Period: 03/30/2026 – 12/11/2026 Weekly pick up beginning March 30th through December 11th.", while the city says "Yard waste collection ends Dec. 11, 2026!" on [/229](https://www.sterlingheights.gov/229/Yard-Waste-Collection) and "The final week of yard waste collection in Sterling Heights is Dec. 7-11, 2026." on [/2534](https://www.sterlingheights.gov/2534/Leaf-Removal-Disposal). The 2027 start date is not published, and the 2024 brochure said "Weekly collection starts April 1 and ends the second week of December."

The city runs no separate leaf pickup, so leaves go in approved yard waste containers on the regular day while the yard waste season lasts. [/2534](https://www.sterlingheights.gov/2534/Leaf-Removal-Disposal) says "The City of Sterling Heights requires residents to properly mulch or remove leaves from their yards. Raking or blowing leaves into the street can cause leaves and debris to collect in storm drains…".

The sources disagree on the Christmas tree window.

- [/1636](https://www.sterlingheights.gov/1636/Refuse-disposal-tips-for-odds-and-ends) says the program "runs Dec. 26, 2026 - Jan. 22, 2027" for trees left at the curb "by 7 a.m. on residents’ normal trash day". The same page also warns "Trees placed at the curb after Jan. 15 will be picked up with the regular trash and placed into a landfill."
- [/229](https://www.sterlingheights.gov/229/Yard-Waste-Collection) lists "Christmas trees - January 2 through February 2".
- Priority Waste says "Christmas trees to be picked during Christmas week and for the four weeks following the Holiday."

Bulk pickup is covered on [/2272](https://www.sterlingheights.gov/2272/Were-on-a-Roll).

- "Bulk items will be serviced on the same day as regular collection without an additional cost."
- "There is a FIVE-ITEM LIMIT for bulk refuse pick up each week."
- "Bundled items must be no more than 4 feet long and weigh no more than 50 pounds."
- "A special pick-up ranges from $137.50 to $275, depending on the size."
- Priority Waste agrees with "Bulk Pick Up/Special Pick Up: Weekly pick up – Limit (5) Items."

Missed pickups go to Priority Waste at 586-228-1200 or to the DPW at 586-446-2440 (Option 8). Priority Waste also notes that "Backdoor service is available for qualified residents over the age of 67 years or residents with a doctor-verified permanent disability."

### 3.5 The GIS pickup day layer

[`Hosted/Trash_Collection/FeatureServer/0`](https://maps.sterling-heights.net/arcgis/rest/services/Hosted/Trash_Collection/FeatureServer/0) returned **HTTP 500 with "Could not access any server machines. Please contact your system administrator."** on every attempt. I tried at 7:16, 7:28, 7:32, 7:34, 7:35, 7:41 and 7:44 p.m. EST, and a background job kept retrying every 90 seconds after that. The paths `/arcgis/rest/services`, `/arcgis/rest/info` and `/portal/sharing/rest` fail the same way, which means the whole ArcGIS Enterprise site is down rather than one layer. The city's "Find My Trash Collection Day" app, which [/171/Maps](https://www.sterlingheights.gov/171/Maps) links at `maps.sterling-heights.net/portal/apps/instant/lookup/index.html?appid=3cbac6bd0a2a426794ae1cb8231f4950`, runs on the same server.

The **day field name, its values and the feature count are therefore unknown**, and no GeoJSON was saved. I found no other copy, because the city's ArcGIS Online services at `services8.arcgis.com/1fbuib72CmL0soAq` (26 of them) include no trash layer, an arcgis.com search finds none, and the Wayback Machine was offline with a 503. Both Priority Waste's [collection map](https://www.prioritywaste.com/wp-content/uploads/2024/04/Sterling-Heights-Collection-Map.jpg) and the city's ["REFUSE COLLECTION DAY" PDF](https://www.sterlingheights.gov/DocumentCenter/View/102), prepared by the Engineering Department and revised in 2016, show five zones labeled MONDAY, TUESDAY, WEDNESDAY, THURSDAY and FRIDAY. Those are map labels and not the layer's attribute values.

## 4. Feeds and endpoints a program can poll

I tested CORS with `curl -H "Origin: https://roboht.github.io" -D -`. **No endpoint returned `Access-Control-Allow-Origin`**, and an OPTIONS preflight to the API returned 405, so a browser app on roboht.github.io needs a fetch on a server or a saved snapshot.

| Feed | URL | What it returns today | Example |
|---|---|---|---|
| SplashModal API | `https://www.sterlingheights.gov/api/v1/SplashModal/Get?targetId=1&targetType=1&requestMode=0` | JSON for the sitewide popup, with Id 1, title "Building Closures", start 12/16/2026 08:00 AM, end 12/17/2026 08:00 PM, LastModifiedOn `2026-12-08T12:10:36.107`, an empty TargetId and TargetType 0 (probe results follow the table) | `{"Id":1,"TargetId":"","TargetType":0,"Title":"Building Closures","StartDate":"12/16/2026","StartTime":"08:00 AM","EndDate":"12/17/2026","EndTime":"08:00 PM","Visibility":1,...}` |
| Alert Center RSS | `https://www.sterlingheights.gov/RSSFeed.aspx?ModID=63&CID=All-0` | an empty channel, while the [Alert Center](https://www.sterlingheights.gov/AlertCenter.aspx) says "There are no active alerts." and has no categories, so the Dec. 17 closure never appeared there | `<channel><title>Sterling Heights, MI - Alert Center</title>…` with no `<item>` |
| News Flash RSS | `https://www.sterlingheights.gov/RSSFeed.aspx?ModID=1&CID=All-newsflash.xml`, with category feeds such as `CID=Library-15` and `CID=Parks-Recreation-16` | 14 items whose `<description>` is empty, so closure text needs the article page | "Have Your-Shelf a Merry Little December at the Library", Tue, 08 Dec 2026, `CivicAlerts.aspx?aid=2128`, whose body lists the library closures |
| Calendar RSS | `https://www.sterlingheights.gov/RSSFeed.aspx?ModID=58&CID=All-calendar.xml`, and `CID=Main-Calendar-14` for the Main Calendar | 23 items (6 on the Main Calendar) covering about two weeks ahead, with `calendarEvent:EventDates`, `EventTimes` and `Location` but no event body | `City Buildings Closed`, ` December 17, 2026 `, `08:30 AM - 05:00 PM`, `Calendar.aspx?EID=10227` |
| **Main Calendar iCal**, the best source for future closures | `https://www.sterlingheights.gov/common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar`, with catID 31 for the Library and 35 for Parks | 145 events from May 21, 2026 to Dec. 20, 2027, including all sixteen closure events, where DESCRIPTION holds only the event URL | `SUMMARY:City Buildings Closed` `DTSTART;TZID=America/New_York:20270705T083000` `UID:11204` |
| Event detail page | `https://www.sterlingheights.gov/Calendar.aspx?EID={id}` | HTML, and the only place that carries the facility list and the refuse note, inside `div[itemprop=description]` | EID 11204 says "…Refuse collection will be delayed one day all week." |
| Facilities module | `https://www.sterlingheights.gov/Facilities/Facility/Details/{id}`, IDs 1 to 54 | HTML with an address and hours for 25 City Hall, 27 Library, 30 DPW, 32 Senior Center, 33 Court, 46 Community Center and 54 Athletic Hub, though some of the hours are stale as section 1 shows | City Hall shows "Monday - Friday 8:30 a.m. - 5:00 p.m." |
| Other `/api/v1/` paths | none | Only `SplashModal/Get` appears in the site scripts (`APIClient.js`, `SplashModalRender.js`, the bundled scripts and the NewsFlash scripts), and `/GetBearerToken`, `/Utility/*` and `/MyAccount/*` are internal paths that I did not call | none |
| Priority Waste page | `https://www.prioritywaste.com/municipality/sterling-heights-mi/` | HTML with the holiday rule, the compost season and the bulk limit | see section 3 |

Each content page calls the SplashModal API with `{targetId: '<pageId>', targetType: 1}`, while the calendar and News Flash pages call it with `{targetId: '', targetType: 0}`. Every targetType 1 call I made returned the same sitewide notice, for page IDs 1 (home), 2170 (Hours), 2136 (Library), 1433, 189 (DPW), 226, 233, 229, 302, 1736, 2180, 2502, 1574, 2137, 1980, 642, 452, 399 and 418 as well as the nonexistent 99999, so **no notice specific to a department exists today**. A targetType 0 call with an empty ID returned the same notice, while targetType 0 with an ID, or targetType 2, 3 or 4, returned an empty object with `"Id":0,"Title":null`. `SplashModalRender.js` shows the notice only when the browser clock falls between the start and end date and time, Visibility is above 0 and Content is not empty. A poller has to apply the same check itself, because the API may keep returning the record after it ends, which I could not test today.

## 5. Separate library, Nature Center and Conservatory sites

The library has no separate site with its own hours. `shpl.net` and `www.shpl.net` answer with a 301 to [/2136/Library](https://www.sterlingheights.gov/2136/Library) on the city site, `https://shpl.net` resets the connection, and hours and closures appear only on [/1433](https://www.sterlingheights.gov/1433/Hours-Location) and in News Flash posts. Library programs run on a separate platform at [sterling-heights.events.mylibrary.digital](https://sterling-heights.events.mylibrary.digital/), titled "Events & Bookings | Sterling Heights Public Library". A Cloudflare challenge blocks curl there with a 403, and in a browser the site lists programs and room bookings with no closure notices. Its "LOCATIONS & HOURS" link points back to `sterling-heights.net/1433/Hours-Location`, and the catalog lives at [shl-slc.na2.iiivega.com](https://shl-slc.na2.iiivega.com/).

The Nature Center and the Conservatory have no separate sites either, since `myshpr.net` answers with a 301 to [/2137/Parks-Recreation](https://www.sterlingheights.gov/2137/Parks-Recreation) and program registration goes through WebTrac at `misterlinghghtsweb.myvscloud.com`. Weather closures for the Conservatory are announced on the Parks and Recreation Weather Hotline at 586-446-2693, according to [/2328](https://www.sterlingheights.gov/2328/Community-Garden-at-Nelson-Park).

## Uncertainties

1. **GIS layer.** The server was down for the whole session, so the day field, its values and the feature count are unknown and no GeoJSON was saved.
2. **Recycling and holiday delays.** No city page says recycling follows the delays, although the hauler's "service day" wording implies it.
3. **Independence Day 2027.** The refuse table leaves it out while the calendar event says collection is delayed one day all week.
4. **Christmas and New Year's 2027.** Only the library has posted closures for Dec. 23 and 24 and Dec. 30 and 31, 2027, and no refuse delay is published for Christmas 2027, which falls on a Saturday.
5. **Athletic Hub over the 2026 holidays.** The city events for Dec. 24 and 25 and Dec. 31 and Jan. 1 do not name the Hub, and only the Parks and Recreation News Flash covers it, through the words "offices and facilities".
6. **Dec. 17 facility list.** The popup names the Athletic Hub and leaves out the 41-A District Court, while the calendar event does the opposite. The Dec. 31 event also leaves out the Conservatory, which is closed for the season anyway, and the Jan. 1 event has no text.
7. **Facilities module hours.** They disagree with the department pages for the Senior Center, Police, Fire, the Court, the Parks and Recreation office and Sunday at the library, and I used the department pages.
8. **The court.** It closes on "federal holidays", and federal holidays missing from the city list, such as Juneteenth (observed Friday, June 18, 2027), are not addressed. Its hours also differ between /2170 and /421.
9. **City Hall counters.** None of them publishes separate hours, so City Hall's hours probably apply, but no page says so.
10. **Unpublished seasonal hours.** The Nature Center has no published summer hours, and the Conservatory has no hours for May before Memorial Day.
11. **Library Friday hours.** The 1 to 5 p.m. Friday schedule is unusual but appears on every city source.
12. **ZIP codes.** They differ between sources for City Hall, the DPW and the Nature Center.
13. **Christmas tree pickup.** The four sources give different windows (section 3.4).
14. **Yard waste 2027.** The start date is not published.
15. **Saturday pickups.** For Christmas and New Year's 2026, "one day delay Friday only" means Saturday pickup by arithmetic, but only the Thanksgiving 2027 event names Saturday outright.
16. **Popup expiry.** I could not observe how the SplashModal API behaves after a notice's end date.
17. **Feed horizons.** The calendar RSS covers about two weeks, and the iCal feed reached Dec. 20, 2027 today under a rule the city does not document.
18. **CORS.** No feed sends CORS headers.

The raw downloads are in `C:\Users\robin\AppData\Local\Temp\claude\bf22369d3b8ec8f2\0eb17dd9-3071-4852-9d44-a9c322481f7e\scratchpad\facilities_research\`, where `pages` holds city pages, `cal` the iCal files and event pages, `feeds` the RSS bodies and headers, `splash` the API probes, `fac` the Facilities module pages, `docs` the PDFs and maps, `news` the News Flash pages, `lib` the library site checks, and `gis` every failed GIS response.
