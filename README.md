# Leaflet Address Search Plugin with Geoapify Autocomplete

Add address autocomplete to a Leaflet map with the Geoapify Geocoding API. This Leaflet control shows address suggestions as a visitor types and returns the selected address so your app can place a marker or move the map. It supports localized suggestions, custom styling, and search results biased toward the visible map area.

[Install the plugin](#installation) · [Set up address search](#quick-start) · [Explore live demos](#live-demos-and-screenshots) · [Review options](#options)

## Installation

Install the Leaflet address search plugin with npm or load its files from a CDN. You also need Leaflet and a [Geoapify API key](https://myprojects.geoapify.com/).

### Install with npm

```bash
npm i @geoapify/leaflet-address-search-plugin
```

Include the Leaflet and plugin stylesheets in your build:

```text
"node_modules/leaflet/dist/leaflet.css",
"node_modules/@geoapify/leaflet-address-search-plugin/dist/L.Control.GeoapifyAddressSearch.min.css"
```

Import Leaflet and the plugin in your JavaScript or TypeScript entry point:

```javascript
import * as L from 'leaflet';
import '@geoapify/leaflet-address-search-plugin';
```

### Load from a CDN

Add the plugin stylesheet and script to your HTML after loading Leaflet:

```html
<link rel="stylesheet" href="https://unpkg.com/@geoapify/leaflet-address-search-plugin@^1/dist/L.Control.GeoapifyAddressSearch.min.css" />
<script src="https://unpkg.com/@geoapify/leaflet-address-search-plugin@^1/dist/L.Control.GeoapifyAddressSearch.min.js"></script>
```

## Quick start

Follow these steps to add Geoapify address autocomplete to your Leaflet map.

### 1. Get a Geoapify API key

Create an API key in [Geoapify MyProjects](https://myprojects.geoapify.com/). See the [Geoapify getting started guide](https://www.geoapify.com/get-started-with-maps-api/) for setup instructions.

Geoapify's Free plan requires no credit card and includes 3,000 credits per day. Check the [current pricing and credit rules](https://www.geoapify.com/pricing/) for your expected map and autocomplete usage.

### 2. Add an address search control to the map

Address autocomplete is a Leaflet control. Add it to your map with your Geoapify API key:

```javascript
const addressSearchControl = L.control.addressSearch(apiKey, { /* options */ });
map.addControl(addressSearchControl);
```

This complete example adds a map tile layer and an address search field:

```javascript
var map = L.map('my-map').setView([48.1500327, 11.5753989], 6);

var myAPIKey = "YOUR_API_KEY"; // Get an API Key on https://myprojects.geoapify.com
var mapURL = `https://maps.geoapify.com/v1/tile/{mapStyle}/{z}/{x}/{y}@2x.png?apiKey={apiKey}`;

// Add map tiles layer. Set 20 as the maximal zoom and provide map data attribution.
L.tileLayer(mapURL, {
  attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> | <a href="https://openmaptiles.org/" rel="nofollow noopener" target="_blank">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" rel="nofollow noopener" target="_blank">© OpenStreetMap</a> contributors',
  apiKey: myAPIKey,
  mapStyle: "osm-bright-smooth", // More map styles on https://apidocs.geoapify.com/docs/maps/map-tiles/
  maxZoom: 20
}).addTo(map);

// Add Geoapify Address Search control
const addressSearchControl = L.control.addressSearch(myAPIKey, {
  position: 'topleft',
  resultCallback: (address) => {
    console.log(address);
  },
  suggestionsCallback: (suggestions) => {
    console.log(suggestions);
  },
  errorCallback: (error) => {
    console.error(error.type, error.message);
  }
});
map.addControl(addressSearchControl);
L.control.zoom({ position: 'bottomright' }).addTo(map);
```

Browser API keys are visible in page source and network requests. Restrict production keys to the expected HTTP referrers or origins in [Geoapify MyProjects](https://myprojects.geoapify.com/help/api-keys/).

See the [Geoapify map tiles documentation](https://apidocs.geoapify.com/docs/maps/map-tiles/) for map styles and URL examples.

## Options

Configure the Leaflet address autocomplete control with these options:

| Option | Type | Default value | Description |
| --- | --- | --- | --- |
| **placeholder** | *string* | "Enter an address here" | Text shown in the Address Search field when it's empty |
| **noResultsPlaceholder** | *string* | "No results found" | Text shown when no results found for the entered address |
| **className** | *string* | `null` | Custom class name added to the control to customize its style |
| **resultsLimit** | *number* | 5 | Number of address suggestions shown in the Address Search drop-down list |
| **debounceDelay** | *number* | 100 | Timeout in ms to execute the Geocoding API call after a user stops typing. The timeout helps to optimize API calls and avoid running unnecessary API requests. |
| **minTextLength** | *number* | 3 | Minimum input length before address search runs |
| autocompleteUrl | *string* | `https://api.geoapify.com/v1/geocode/autocomplete` | Address search endpoint. Use a trusted HTTPS endpoint because the API key is sent to it. |
| lang | *language code* | `null` | Result language; see the [localization demo](https://geoapify.github.io/leaflet-address-search-plugin/examples/localization.html) for supported languages |
| mapViewBias | *boolean* | false | Add a bias to the map view to search addresses nearby first |
| resultCallback | *(address) => {}* | `null` | Callback to notify when a user has selected an address |
| suggestionsCallback | *(addresses: []) => {}* | `null` | Callback to notify when new suggestions have been obtained for the entered text |
| errorCallback | *(error) => {}* | `null` | Callback for a failed search. The error has `type` (`network`, `http`, or `invalid-response`), `message`, and `query`; HTTP errors also have `status`. Canceled and outdated searches do not trigger it. |

## Address result data

The selected address and suggestions use the Geoapify address format. See the [Address Autocomplete API documentation](https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/) for the response fields.

## Live demos and screenshots

### Address autocomplete

Add an address search field to a Leaflet map and center the map on a selected result. [Try the address autocomplete demo](https://geoapify.github.io/leaflet-address-search-plugin/) · [View the example source on GitHub](https://github.com/geoapify/leaflet-address-search-plugin/blob/main/index.html)

![Address search field above a Leaflet map](https://raw.githubusercontent.com/geoapify/leaflet-address-search-plugin/main/docs/screenshots/address-search.png)

### Custom styling

Apply a CSS class to style the search field alongside a different map theme. [Try the custom styling demo](https://geoapify.github.io/leaflet-address-search-plugin/examples/styling.html) · [View the styling example on GitHub](https://github.com/geoapify/leaflet-address-search-plugin/blob/main/examples/styling.html)

![Orange styled address search field on a grey map](https://raw.githubusercontent.com/geoapify/leaflet-address-search-plugin/main/docs/screenshots/styling.png)

### Localization

Set the search language and translate the input placeholder and no-results message. [Try the localization demo](https://geoapify.github.io/leaflet-address-search-plugin/examples/localization.html) · [View the localization example on GitHub](https://github.com/geoapify/leaflet-address-search-plugin/blob/main/examples/localization.html)

![Spanish address search placeholder above a Leaflet map](https://raw.githubusercontent.com/geoapify/leaflet-address-search-plugin/main/docs/screenshots/localization.png)

### Search near the map view

Bias suggestions toward the visible map area and start near the visitor's approximate location. [Try the nearby search demo](https://geoapify.github.io/leaflet-address-search-plugin/examples/user-location.html) · [View the nearby search example on GitHub](https://github.com/geoapify/leaflet-address-search-plugin/blob/main/examples/user-location.html)

![Address search field on a map centered near the visitor](https://raw.githubusercontent.com/geoapify/leaflet-address-search-plugin/main/docs/screenshots/nearby.png)

### Suggestion markers

Display address suggestions as markers on the map while the search list is open. [Try the suggestion markers demo](https://geoapify.github.io/leaflet-address-search-plugin/examples/icons.html) · [View the marker example on GitHub](https://github.com/geoapify/leaflet-address-search-plugin/blob/main/examples/icons.html)

![Five address suggestions and their markers on a dark Leaflet map](https://raw.githubusercontent.com/geoapify/leaflet-address-search-plugin/main/docs/screenshots/markers.png)

## About Geoapify

[Geoapify Location Platform](https://www.geoapify.com/) offers APIs and components for digital maps and spatial solutions:

* Map tiles
* Geocoding / Reverse Geocoding / Address Autocomplete
* Routing / Time-Distance Matrix / Snap-to-Roads
* Vehicle Route Optimization
* Isochrones and Isodistances

Businesses can use the APIs as building blocks to solve various tasks in Logistics, Real Estate, Travel & Entertainment, and other areas.
