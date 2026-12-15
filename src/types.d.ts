declare module 'wink-lemmatizer' {
  const l: { noun(w: string): string; verb(w: string): string; adjective(w: string): string };
  export default l;
}
declare module 'vader-sentiment' {
  const v: { SentimentIntensityAnalyzer: { polarity_scores(s: string): { neg: number; neu: number; pos: number; compound: number } } };
  export default v;
}
