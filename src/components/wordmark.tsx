import Svg, { Circle, Path } from 'react-native-svg';
import { wordmark } from '../constants/wordmark';

export function Wordmark({ color }: { color: string }) {
  return (
    <Svg width={79} height={20} viewBox={wordmark.viewBox} accessible accessibilityLabel="AntiLate">
      <Path d={wordmark.letters} fill={color} />
      <Circle {...wordmark.dot} />
    </Svg>
  );
}
