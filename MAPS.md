# openrouteservice in Arrivio

The app has no credential-entry controls. The local prototype loads js/maps-local.js before js/maps-config.js on each location-enabled page. This untracked file sets window.ARRIVIO_ORS_KEY. Exclude it from public deployments and shared copies.

Browser configuration is visible to visitors. Keep private credentials out of static builds and use a server-side proxy for public deployment.

With a key connected, opening a populated location field or typing sends search text to openrouteservice. Suggestions favor Kuala Lumpur. Selecting a suggestion keeps the coordinates in session storage for routing. Current Location requests permission only when tapped. Saved event addresses remain in local storage.

Choose **Estimate** in Muse, Schedule or Home to request a car or walking route. Choose **Directions** to open the turn-by-turn page. The first selected travel mode in profile order applies. Times use the event start, arrival buffer, estimated travel duration, preparation and meal time. The service does not supply live traffic or bus schedules here. Home displays a 30-minute sample until a route is requested.

[API documentation](https://openrouteservice.org/dev/#/api-docs) · © openrouteservice.org by HeiGIT | Map data © OpenStreetMap contributors
