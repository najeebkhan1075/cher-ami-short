import React from "react";
import { Composition } from "remotion";
import { CherAmiShort, CHER_AMI_FRAMES } from "./videos/cher-ami/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CherAmiShort" component={CherAmiShort} durationInFrames={CHER_AMI_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
