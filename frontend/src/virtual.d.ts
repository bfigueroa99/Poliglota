declare module 'virtual:poliglota-manifest' {
  const tracks: import('./core/types').TrackSummary[];
  export default tracks;
}

declare module 'virtual:poliglota-search' {
  const index: import('./content/search').SearchIndexData;
  export default index;
}
