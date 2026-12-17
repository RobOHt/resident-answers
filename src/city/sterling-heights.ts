/**
 * Everything specific to one city lives here: names, time zone, and the public endpoints the tools read.
 * A second city would be a second file with the same shape.
 */
export interface CityConfig {
  id: string;
  name: string;
  shortName: string;
  state: string;
  timeZone: string;
  website: string;
  endpoints: {
    /** CivicPlus homepage pop-up ("splash modal"), served as JSON. Not in the page HTML, so crawlers miss it. */
    splashModal: string;
    alertCenterRss: string;
    newsFlashRss: string;
    calendarRss: string;
    /** iCalendar feed of the Main Calendar, where "City Buildings Closed" events are posted months ahead. */
    calendarIcal: string;
    refusePage: string;
    permitsPage: string;
    hoursPage: string;
    /** Parcels with address and zoning district, hosted on ArcGIS Online (CORS *). */
    parcels: string;
    /** The zoning map (district polygons), updated more recently than the parcel layer's zoning field. */
    zoningMap: string;
    /** Refuse collection districts on the city's own ArcGIS Server. */
    trashCollection: string;
    trashLookupApp: string;
    zoningMapPdf: string;
    codeLibrary: string;
  };
  /**
   * The only parcel fields any tool may request. The layer also carries owner names and sale prices,
   * which a resident assistant has no reason to read, so they are never asked for.
   */
  parcelFields: string[];
}

export const STERLING_HEIGHTS: CityConfig = {
  id: 'sterling-heights',
  name: 'City of Sterling Heights',
  shortName: 'Sterling Heights',
  state: 'MI',
  timeZone: 'America/Detroit',
  website: 'https://www.sterlingheights.gov',
  endpoints: {
    splashModal: 'https://www.sterlingheights.gov/api/v1/SplashModal/Get?targetId=1&targetType=1&requestMode=0',
    alertCenterRss: 'https://www.sterlingheights.gov/RSSFeed.aspx?ModID=63&CID=All-0',
    newsFlashRss: 'https://www.sterlingheights.gov/RSSFeed.aspx?ModID=1&CID=All-newsflash.xml',
    calendarRss: 'https://www.sterlingheights.gov/RSSFeed.aspx?ModID=58&CID=All-calendar.xml',
    calendarIcal: 'https://www.sterlingheights.gov/common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar',
    refusePage: 'https://www.sterlingheights.gov/226/Refuse-Collection',
    permitsPage: 'https://www.sterlingheights.gov/1902/Permit-Applications',
    hoursPage: 'https://www.sterlingheights.gov/Facilities',
    parcels: 'https://services8.arcgis.com/1fbuib72CmL0soAq/arcgis/rest/services/Tax_Parcel/FeatureServer/0',
    zoningMap: 'https://services8.arcgis.com/1fbuib72CmL0soAq/arcgis/rest/services/Zoning_New/FeatureServer/0',
    trashCollection: 'https://maps.sterling-heights.net/arcgis/rest/services/Hosted/Trash_Collection/FeatureServer/0',
    trashLookupApp:
      'https://maps.sterling-heights.net/portal/apps/instant/lookup/index.html?appid=3cbac6bd0a2a426794ae1cb8231f4950',
    zoningMapPdf: 'https://www.sterlingheights.gov/DocumentCenter/View/18347/Zoning-Maps-2025',
    codeLibrary: 'https://codelibrary.amlegal.com/codes/sterlingheights/latest/sterlinghts_mi/0-0-0-76699',
  },
  parcelFields: [
    'parcel_id',
    'address',
    'property_address_combined',
    'property_address_number',
    'property_address_street',
    'unitorapt',
    'zoning_primary',
    'parc_use_d',
    'total_acreage',
    'frontage',
  ],
};
