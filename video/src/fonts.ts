import { loadFont as loadPlayfair } from '@remotion/google-fonts/PlayfairDisplay';
import { loadFont as loadOnest } from '@remotion/google-fonts/Onest';
import { loadFont as loadJetBrainsMono } from '@remotion/google-fonts/JetBrainsMono';

const playfair = loadPlayfair('normal', {
  weights: ['500', '600', '700'],
  subsets: ['latin'],
});

const onest = loadOnest('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
});

const mono = loadJetBrainsMono('normal', {
  weights: ['400', '500', '600'],
  subsets: ['latin'],
});

export const FONTS = {
  serif: playfair.fontFamily,
  sans: onest.fontFamily,
  mono: mono.fontFamily,
} as const;
