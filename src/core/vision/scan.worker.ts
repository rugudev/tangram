import { PUZZLE_CATALOG } from '../puzzles/catalog';
import { scanPuzzlePhoto } from './matcher';
import type { RgbaImage } from './types';

self.onmessage = ({ data }: MessageEvent<RgbaImage>) => {
  self.postMessage(scanPuzzlePhoto(data, PUZZLE_CATALOG));
};
