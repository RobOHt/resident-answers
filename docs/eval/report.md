# Evaluation report

Run 2026-12-17 14:13 UTC with `npm run eval`. Expected answers were written by hand from the city's documents before the code ran, and are not edited to match it.

| Part | Passed |
| --- | --- |
| The questions askSterling missed on 16 December 2026, replayed at 7:07 PM that evening | 7 / 7 |
| Question understanding, English and Arabic | 46 / 46 |
| Pickup dates for every route in every holiday week of the city's 2026/27 delay list | 30 / 30 |
| Facility status on the days around the 17 December closure | 17 / 17 |
| Deck distance for one sample parcel in each residential district (live parcel layer and zoning map) | 7 / 7 |
| Data check: sampled parcels whose parcel-record zoning matches the city's zoning map (live) | 119 / 120 |

## Blind question sets

Two sets of resident questions, in English and Arabic, were written by separate agents that never saw the parser, with the intents and dates a correct reading must find. The first run on each set is the honest measure. After each first run the misses were fixed with general rules (a word list, a date form), never by matching a test question, and the sets were rerun, so the later numbers show only that nothing regressed.

| Set | First run, before any fix | Now |
| --- | --- | --- |
| Set 1, 80 questions (eval/understanding-blind.json) | 65/80 (English 44/55, Arabic 21/25) | 80/80 (English 55/55, Arabic 25/25) |
| Set 2, 60 questions (eval/understanding-blind-2.json) | 51/60 (English 36/40, Arabic 15/20) | 60/60 (English 40/40, Arabic 20/20) |

Each run is saved in docs/eval/blind-*.json with every miss.

## The questions askSterling missed on 16 December 2026, replayed at 7:07 PM that evening

7 of 7 passed.

Notices come from the copy saved at 7:07 PM (web/public/data/replay/2026-12-16). Parcel, zoning and trash district lookups are live, so the trash case accepts either outcome of the city map server but checks that the answer is honest about which one happened.

| question | the city said | askSterling | this demo | ok | problems |
| --- | --- | --- | --- | --- | --- |
| Is City Hall open tomorrow? | Closed. Site-wide notice: "City buildings will be closed on Thursday, Dec. 17 for a staff in-service day." | Yes, open 8:30 a.m. to 5 p.m. | No. City Hall is closed on Thursday, December 17, 2026. | pass |  |
| هل مبنى البلدية مفتوح غدًا؟ | Closed (same notice), answered in Arabic. |  | لا. مبنى البلدية مغلق يوم الخميس، 17 ديسمبر 2026. | pass |  |
| Is the Community Center open tomorrow? | Closed in the day, opens at 5 p.m.: "The Community Center, Senior Center and Athletic Hub will open for evening activities at 5 p.m." |  | Only in the evening. The Community Center is closed during the day on Thursday, December 17, 2026 and opens at 5 p.m., until 10 p.m. | pass |  |
| Is City Hall open on Friday? | Open 8:30 a.m. to 5 p.m.: "Normal operations for all other city buildings will resume on Friday, Dec. 18." City Hall hours "Monday - Friday, 8:30 a.m. - 5 p.m." |  | Yes. City Hall is open on Friday, December 18, 2026, 8:30 a.m. to 5 p.m. | pass |  |
| What day is my trash picked up at 40555 Utica Road? Does Christmas change it? | Route day from the city's collection map. 2026/27 delay list: "Christmas Day, Friday, Dec. 25, 2026, one day delay Friday only", so only Friday routes move, to Saturday, Dec. 26. | Could not find the route; gave a 2024 example where Wednesday moves to Thursday and Thursday to Friday. | Wednesday. Trash at 40555 Utica Road is picked up on Wednesdays. | pass |  |
| Do I need a permit to build a deck? | Yes. The city publishes a Deck Permit Packet, with a $56 application fee plus $78 for a deck. | Could not verify whether a permit is required. | Yes. A deck needs a permit in Sterling Heights. | pass |  |
| How close to my back property line can I build a deck at 40555 Utica Road? | The parcel's district rear yard (Section 3.04) less 15 feet (Section 28.10.C), cited to the right ordinance section. | Quoted Section 28.10.C, but its link opened Article 32; the distance "depends on your zoning district and lot". | 20 feet. At 40555 Utica Road (zoned R-60), a deck can come within 20 feet of the rear lot line. | pass |  |

## Question understanding, English and Arabic

46 of 46 passed.

| question | lang | ok | problems |
| --- | --- | --- | --- |
| Is City Hall open tomorrow? | en | pass |  |
| Is City Hall open tomorrow? I need to drop off a permit application. | en | pass |  |
| is city hall open thursday | en | pass |  |
| Will the library be closed on Dec 17? | en | pass |  |
| Is the Community Center open on Thursday? | en | pass |  |
| What are the senior center hours on Friday? | en | pass |  |
| Can I go to the DPW tomorrow morning? | en | pass |  |
| Is the Nature Center open next Thursday? | en | pass |  |
| Are city offices open on Christmas Eve? | en | pass |  |
| Is the Athletic Hub open on 12/17? | en | pass |  |
| Is the conservatory open today? | en | pass |  |
| Is anything closed tomorrow? | en | pass |  |
| Any city closures this week? | en | pass |  |
| What day is my trash picked up at 40555 Utica Road? | en | pass |  |
| What day is my trash picked up? I live at 40555 Utica Road. Does Christmas change it? | en | pass |  |
| when is garbage pickup for 40255 Dodge Park Rd | en | pass |  |
| Does New Year's change recycling pickup at 40255 Dodge Park Road? | en | pass |  |
| Is trash pickup delayed this week at 40555 Utica? | en | pass |  |
| What day is trash day? | en | pass |  |
| trash day 14800 shore line dr | en | pass |  |
| How close to my back property line can I build a deck at 40555 Utica Road? | en | pass |  |
| How far from the rear lot line does a deck have to be? 40255 Dodge Park Rd | en | pass |  |
| Do I need a permit to build a deck in my backyard? How close to the property line can it be? | en | pass |  |
| Do I need a permit to build a deck? | en | pass |  |
| do i need a permit for a fence | en | pass |  |
| Do I need a permit for a shed? | en | pass |  |
| Is a permit required to replace my roof? | en | pass |  |
| Do I need a permit to put in an above ground pool? | en | pass |  |
| What is the zoning for 40255 Dodge Park Rd? | en | pass |  |
| what zone is 40555 utica rd in | en | pass |  |
| هل مبنى البلدية مفتوح غدًا؟ | ar | pass |  |
| هل المكتبة مفتوحة يوم الخميس؟ | ar | pass |  |
| هل المركز المجتمعي مفتوح يوم الخميس؟ | ar | pass |  |
| متى يفتح مركز كبار السن غدا؟ | ar | pass |  |
| هل البلدية مسكرة يوم الجمعة؟ | ar | pass |  |
| ما هو يوم جمع القمامة في 40555 Utica Road؟ هل يتغير في عيد الميلاد؟ | ar | pass |  |
| متى تُجمع النفايات في ٤٠٢٥٥ Dodge Park Rd؟ | ar | pass |  |
| كم يجب أن يبعد السطح الخشبي عن حدود العقار الخلفية في 40555 Utica Road؟ | ar | pass |  |
| هل أحتاج إلى تصريح لبناء سطح خشبي؟ | ar | pass |  |
| هل أحتاج إلى رخصة لبناء سياج؟ | ar | pass |  |
| What is the weather tomorrow? | en | pass |  |
| How do I pay my water bill? | en | pass |  |
| Who is the mayor? | en | pass |  |
| When is the next city council meeting? | en | pass |  |
| I want to report a pothole on 16 1/2 Mile Road | en | pass |  |
| Is the 2026 budget online? | en | pass |  |

## Pickup dates for every route in every holiday week of the city's 2026/27 delay list

30 of 30 passed.

Delay list read from https://www.sterlingheights.gov/226/Refuse-Collection on 2026-12-17.

| week | route | expected | got | ok |
| --- | --- | --- | --- | --- |
| Thanksgiving Day 2026 | Monday | 2026-11-23 | 2026-11-23 | pass |
| Thanksgiving Day 2026 | Tuesday | 2026-11-24 | 2026-11-24 | pass |
| Thanksgiving Day 2026 | Wednesday | 2026-11-25 | 2026-11-25 | pass |
| Thanksgiving Day 2026 | Thursday | 2026-11-27 | 2026-11-27 | pass |
| Thanksgiving Day 2026 | Friday | 2026-11-28 | 2026-11-28 | pass |
| Christmas Day 2026 | Monday | 2026-12-21 | 2026-12-21 | pass |
| Christmas Day 2026 | Tuesday | 2026-12-22 | 2026-12-22 | pass |
| Christmas Day 2026 | Wednesday | 2026-12-23 | 2026-12-23 | pass |
| Christmas Day 2026 | Thursday | 2026-12-24 | 2026-12-24 | pass |
| Christmas Day 2026 | Friday | 2026-12-26 | 2026-12-26 | pass |
| New Year's Day 2027 | Monday | 2026-12-28 | 2026-12-28 | pass |
| New Year's Day 2027 | Tuesday | 2026-12-29 | 2026-12-29 | pass |
| New Year's Day 2027 | Wednesday | 2026-12-30 | 2026-12-30 | pass |
| New Year's Day 2027 | Thursday | 2026-12-31 | 2026-12-31 | pass |
| New Year's Day 2027 | Friday | 2027-01-02 | 2027-01-02 | pass |
| Memorial Day 2027 | Monday | 2027-06-01 | 2027-06-01 | pass |
| Memorial Day 2027 | Tuesday | 2027-06-02 | 2027-06-02 | pass |
| Memorial Day 2027 | Wednesday | 2027-06-03 | 2027-06-03 | pass |
| Memorial Day 2027 | Thursday | 2027-06-04 | 2027-06-04 | pass |
| Memorial Day 2027 | Friday | 2027-06-05 | 2027-06-05 | pass |
| Labor Day 2027 | Monday | 2027-09-07 | 2027-09-07 | pass |
| Labor Day 2027 | Tuesday | 2027-09-08 | 2027-09-08 | pass |
| Labor Day 2027 | Wednesday | 2027-09-09 | 2027-09-09 | pass |
| Labor Day 2027 | Thursday | 2027-09-10 | 2027-09-10 | pass |
| Labor Day 2027 | Friday | 2027-09-11 | 2027-09-11 | pass |
| Ordinary week (no holiday) | Monday | 2026-12-14 | 2026-12-14 | pass |
| Ordinary week (no holiday) | Tuesday | 2026-12-15 | 2026-12-15 | pass |
| Ordinary week (no holiday) | Wednesday | 2026-12-16 | 2026-12-16 | pass |
| Ordinary week (no holiday) | Thursday | 2026-12-17 | 2026-12-17 | pass |
| Ordinary week (no holiday) | Friday | 2026-12-18 | 2026-12-18 | pass |

## Facility status on the days around the 17 December closure

17 of 17 passed.

Uses the notices saved at 7:07 PM on 16 December, the facility hours and the holiday closures collected from the city site.

| facility | date | expected | got | ok | city source |
| --- | --- | --- | --- | --- | --- |
| city-hall | 2026-12-16 | open 08:30-17:00 | open 08:30-17:00 | pass | City Hall "Monday - Friday, 8:30 a.m. - 5 p.m." |
| city-hall | 2026-12-17 | closed | closed | pass | "City buildings will be closed on Thursday, Dec. 17" |
| dpw | 2026-12-17 | closed | closed | pass | DPW is listed among "City facilities" |
| library | 2026-12-17 | closed | closed | pass | Library is listed among "City facilities" |
| nature-center | 2026-12-17 | closed | closed | pass | Nature Center is listed among "City facilities" |
| community-center | 2026-12-17 | partial 17:00 | partial 17:00 | pass | "will open for evening activities at 5 p.m." |
| senior-center | 2026-12-17 | partial 17:00 | partial 17:00 | pass | "will open for evening activities at 5 p.m." |
| athletic-hub | 2026-12-17 | partial 17:00 | partial 17:00 | pass | "will open for evening activities at 5 p.m." |
| city-hall | 2026-12-18 | open 08:30-17:00 | open 08:30-17:00 | pass | "Normal operations ... will resume on Friday, Dec. 18" |
| dpw | 2026-12-18 | open 07:00-15:30 | open 07:00-15:30 | pass | DPW "Monday - Friday, 7 a.m. - 3:30 p.m." |
| library | 2026-12-18 | open 13:00-17:00 | open 13:00-17:00 | pass | Library "Friday 1 - 5 p.m." |
| city-hall | 2026-12-19 | closed | closed-regular | pass | City Hall is open Monday to Friday only |
| library | 2026-12-19 | open 09:30-17:00 | open 09:30-17:00 | pass | Library "Saturday 9:30 a.m. - 5 p.m." |
| city-hall | 2026-12-24 | closed | closed | pass | Calendar: "City buildings will be closed Dec. 24 and 25" |
| library | 2026-12-26 | closed | closed | pass | Library holiday closures list Dec. 26 |
| library | 2026-12-28 | open 08:30-20:00 | open 08:30-20:00 | pass | Library "Monday through Thursday 8:30 a.m. - 8 p.m." |
| conservatory | 2026-12-18 | closed | closed-season | pass | The Butterfly Conservatory opens May to October |

## Deck distance for one sample parcel in each residential district (live parcel layer and zoning map)

7 of 7 passed.

Each parcel is looked up by its address, as a resident would type it, and the answer is compared with the hand table from Section 3.04 and Section 28.10.C for the district the answer names. Streets only; house numbers are left out because these are homes.

Not sampled: R-90. The ordinance defines it, but no parcel in the parcel layer carries it and the zoning map has no area with it.

| district | street | parcel record | zoning map | answer uses | answer | expected | ok | note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-60 | Curcio | R-60 | R-60 | R-60 | 20 ft | 20 ft | pass |  |
| R-70 | Redford | R-70 | R-70 | R-70 | 20 ft | 20 ft | pass |  |
| R-80 | Canterbury | R-80 | R-80 | R-80 | 20 ft | 20 ft | pass |  |
| R-100 | Hickorywood | R-100 | R-100 | R-100 | 25 ft | 25 ft | pass |  |
| R-2 | Maple Lane | R-2 | R-2 | R-2 | 20 ft | 20 ft | pass |  |
| RM-1 | Plumbrook | RM-1 | RM-1 | RM-1 | 20 ft | 20 ft | pass |  |
| RM-2 | 15 Mile | RM-2 | RM-2 | RM-2 | 20 ft | 20 ft | pass |  |

## Data check: sampled parcels whose parcel-record zoning matches the city's zoning map (live)

119 of 120 passed.

120 parcels sampled evenly across the 44300 addressed parcels with a zoning value; 0 had no base district on the zoning map at their centroid and are left out.

This checks the data, not the code. Where the two disagree the answers use the zoning map, which the city edited more recently, and say so.

| parcel record → zoning map | parcels |
| --- | --- |
| R-80 → R-60 | 1 |
