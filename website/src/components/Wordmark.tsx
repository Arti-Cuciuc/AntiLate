import { wordmark } from '../../../src/constants/wordmark';

export function Wordmark() {
  return (
    <svg role="img" aria-label="AntiLate" viewBox={wordmark.viewBox} width="3.94em" height="1em">
      <path d={wordmark.letters} fill="currentColor" />
      <circle {...wordmark.dot} />
    </svg>
  );
}
