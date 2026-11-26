import React from 'react';
import { Composition } from 'remotion';
import { VIDEO } from './config';
import { RedditSearchLaunch } from './Video';
import './fonts';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="RedditSearchLaunch"
      component={RedditSearchLaunch}
      durationInFrames={VIDEO.durationInFrames}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
  );
};
