// Classify the two arguments of the elapsed-time sense of TAKE independently.
// Only registered time measures are durations. A calendar label alone would
// not be a duration, even if it could be the antecedent of WHEN.
export function syntax095(base) {
  return {...base, durationMeasures:['lex.time.noun','lex.day.noun']};
}
