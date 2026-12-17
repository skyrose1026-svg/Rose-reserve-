# Market data audit

Reviewed 2026-12-16. The app is a static React/Vite application. There is no quote adapter, remote provider, credential configuration or server API. Existing prices are manually entered USD values and dates. Preserve those values and local instrument UUIDs.

## Candidate reviewed — Alpha Vantage

Official sources

- [Support and quota](https://www.alphavantage.co/support/)
- [API documentation](https://www.alphavantage.co/documentation/)
- [Terms of service](https://www.alphavantage.co/terms_of_service/)
- [Market data policy](https://www.alphavantage.co/realtime_data_policy/)

Standard free access permits 25 requests daily. Verified educational/open-source exceptions require provider verification and are not assumed here. Global equity daily time series and symbol search are documented. Daily compact history provides 100 points. Full daily history is premium. Weekly history covers 25+ years. Real-time and 15-minute delayed US stock data require paid entitlements. Index endpoints are premium. A free end-of-day quote must not be described as live or 15-minute delayed.

A provider-issued API key is required. No existing server can hold it. Browser CORS support is not established by the reviewed documentation, and would not make embedding a key acceptable. No browser calls are enabled.

Terms grant personal non-commercial platform use subject to the agreement. These pages do not establish blanket public redistribution, cache duration or attribution/display permissions for this application. Those permissions must be confirmed before deployment with data. Display source and quote date, and retain provider attribution and restrictions once approved. No caching permission is inferred from an example response.

## Delivered capability

Market Explorer displays an honest disconnected state, candidate benchmark ETF proxies and eleven sector ETF proxies with unavailable values. These are a prospective coverage list, not provider-supported or fetched records. QQQ is labeled Nasdaq-100 ETF proxy. No market-session status, price change, ranking or market conclusion is invented. Manual holdings and quotes remain separate and usable.

The provider-independent normalizer, in-memory shared cache and request coordinator are tested with mocks only. No transport is installed or invoked by the UI. It supports deduplication, sequential priority, cooldowns, bounded backoff, Retry-After and stale preservation for a future approved adapter. Hidden-page scheduling and obsolete-response guards are included. Search remains synchronous over local securities, so there are no remote search responses to race.

Live benchmark and sector prices, historical comparisons, market-wide discovery and reliable session status are unavailable. A future connection needs an approved credential-holding backend, validated provider instrument IDs, entitlements and display/cache permission. Provider-specific refresh and retention settings must be configured there. No financial schema change or backup migration is needed in this phase.
