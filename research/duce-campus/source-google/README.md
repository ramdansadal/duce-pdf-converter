# Google source responses

Retrieved 2026-12-17 through `fetch_page`.

- `cog-info.json`: normalized JSON content from `https://titiler.xyz/cog/info?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif`.
- `cog-object-metadata.json`: normalized JSON content from `https://storage.googleapis.com/storage/v1/b/open-buildings-temporal-data/o/v1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif`.

The COG itself was not downloaded. Point values and their exact query URLs are in `../height-samples.json`; manually recorded response triplets are in `../height-patches/`. These metadata files are normalized copies, not byte-for-byte HTTP archives.

No whole-raster GET statistics response is included as campus evidence: controlled tests showed that `/cog/statistics` ignores `bbox`. No campus crop or polygon-zonal statistics were obtained.
