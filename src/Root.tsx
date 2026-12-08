import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { NoonsShort, NOONS_FRAMES } from "./videos/noons/Noons";
import { PiscesShort, PISCES_FRAMES } from "./videos/pisces/Pisces";
import { BettyShort, BETTY_FRAMES } from "./videos/betty/Betty";
import { HouseTest, HOUSE_FRAMES } from "./videos/house/House";
import { WojtekShort, WOJTEK_FRAMES } from "./videos/wojtek/Wojtek";
import { VirginiaShort, VIRGINIA_FRAMES } from "./videos/virginia/Virginia";
import { BonattiShort, BONATTI_FRAMES } from "./videos/bonatti/Bonatti";
import { MatterhornShort, MATTERHORN_FRAMES } from "./videos/matterhorn/Matterhorn";

export const Root: React.FC = () => (
  <>
    <Composition id="BettyShort" component={BettyShort} durationInFrames={BETTY_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="WojtekShort" component={WojtekShort} durationInFrames={WOJTEK_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="VirginiaShort" component={VirginiaShort} durationInFrames={VIRGINIA_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="BonattiShort" component={BonattiShort} durationInFrames={BONATTI_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="MatterhornShort" component={MatterhornShort} durationInFrames={MATTERHORN_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="HouseTest" component={HouseTest} durationInFrames={HOUSE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PiscesShort" component={PiscesShort} durationInFrames={PISCES_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="NoonsShort" component={NoonsShort} durationInFrames={NOONS_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
