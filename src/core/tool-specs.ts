/**
 * Names, titles and descriptions of the tools, shared by the MCP server and the page.
 * Descriptions are written for a model deciding which tool to call.
 */
export interface ToolSpec {
  name: string;
  title: string;
  description: string;
}

export const TOOL_SPECS: ToolSpec[] = [
  {
    name: 'find_address',
    title: 'Find a Sterling Heights address and its parcel',
    description:
      'Matches a street address in Sterling Heights, Michigan to its parcel, returning the parcel id, zoning district and location. Use it to confirm an address before other address tools. Never returns owner information.',
  },
  {
    name: 'city_notices',
    title: "Today's city notices for a date",
    description:
      'Returns the notices the City of Sterling Heights has posted on its website (homepage pop-up, Alert Center, closure news) that mention a date, with the verbatim text and when they were last checked. Call this before telling a resident that anything is open or normal on a given day.',
  },
  {
    name: 'facility_status',
    title: 'Is a city building open on a date',
    description:
      'Says whether a city building (City Hall, DPW, Library, Community Center, Senior Center, Nature Center, Conservatory, Athletic Hub) is open on a date, combining regular hours, holiday closures and posted notices. Returns closed, partial (with the time it opens or closes), open, or unknown when the notices could not be checked.',
  },
  {
    name: 'trash_pickup',
    title: 'Trash day for an address, with holiday delays',
    description:
      "Returns the refuse collection weekday for a Sterling Heights address and the actual pickup date for a date or week, applying the city's current holiday delay list. Pass a holiday date to see whether that holiday moves this address's pickup.",
  },
  {
    name: 'zoning_lookup',
    title: 'Zoning district and yard requirements for an address',
    description:
      "Returns a parcel's zoning district and that district's dimensional rules (front, side and rear yards, height) from the Sterling Heights Zoning Ordinance, with section links.",
  },
  {
    name: 'deck_rules',
    title: 'How close a deck can be to the rear lot line',
    description:
      'Computes how close a decorative deck may come to the rear lot line at an address: the district’s required rear yard minus the 15 feet a deck may project into it under Section 28.10, plus the section’s conditions and the deck permit requirement.',
  },
  {
    name: 'permit_requirements',
    title: 'Does a home project need a permit',
    description:
      'Says whether a residential project (deck, fence, shed, pool, driveway, roof) needs a City of Sterling Heights permit, with the documents the city asks for and links to them.',
  },
];
