import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { CaptionPill } from './components/CaptionPill';
import { COLORS, SCENES } from './config';
import { Scene1Hook } from './scenes/Scene1Hook';
import { Scene2Noise } from './scenes/Scene2Noise';
import { Scene3Architecture } from './scenes/Scene3Architecture';
import { Scene4ProductUI } from './scenes/Scene4ProductUI';
import { Scene5Payoff } from './scenes/Scene5Payoff';
import { Scene6Finale } from './scenes/Scene6Finale';

export const RedditSearchLaunch: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgVoid }}>
      <Audio src={staticFile('master-audio.wav')} volume={1.0} />

      <Sequence from={SCENES.hook.start} durationInFrames={SCENES.hook.duration}>
        <Scene1Hook />
      </Sequence>

      <Sequence from={SCENES.noise.start} durationInFrames={SCENES.noise.duration}>
        <Scene2Noise />
      </Sequence>

      <Sequence from={SCENES.arch.start} durationInFrames={SCENES.arch.duration}>
        <Scene3Architecture />
      </Sequence>

      <Sequence from={SCENES.ui.start} durationInFrames={SCENES.ui.duration}>
        <Scene4ProductUI />
      </Sequence>

      <Sequence from={SCENES.payoff.start} durationInFrames={SCENES.payoff.duration}>
        <Scene5Payoff />
      </Sequence>

      <Sequence from={SCENES.finale.start} durationInFrames={SCENES.finale.duration}>
        <Scene6Finale />
      </Sequence>

      <CaptionPill />
    </AbsoluteFill>
  );
};
