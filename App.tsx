import React, { useEffect, useRef, useState } from 'react';
import {
  ViroARScene,
  ViroARSceneNavigator,
  ViroARImageMarker,
  ViroVideo,
  ViroARTrackingTargets,
  ViroAmbientLight,
} from '@reactvision/react-viro';
import { StyleSheet } from 'react-native';

const MARKER_IMAGE_URL =
  'https://spreadd-mr.s3.ap-southeast-1.amazonaws.com/64c3b309943dbc0012310e43/5vS4fB/Blue+And+Green+Minimal+Boost+Your+Start-up+Instagram+Post.png';

const VIDEO_URL =
  'https://spreadd-mr.s3.ap-southeast-1.amazonaws.com/64c3b309943dbc0012310e43/5vS4fB/Video-93.mp4';

const MARKER_WIDTH_M = 1.165; // physical width of your printed marker (meters)
const videoDimensions = { width: 720, height: 1280 };

const MRScene = () => {
  const videoRef = useRef(null);
  const [paused, setPaused] = useState(true);
  const aspectRatio = videoDimensions.height / videoDimensions.width;

  const lastSeenRef = useRef(Date.now());
  const seenTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Register target once per scene render
  ViroARTrackingTargets.createTargets({
    campaignMarker: {
      source: { uri: MARKER_IMAGE_URL },
      orientation: 'Up',
      physicalWidth: MARKER_WIDTH_M,
    },
  });

  // Heartbeat checker: if we haven't seen a "visible" update recently, pause.
  useEffect(() => {
    seenTimerRef.current = setInterval(() => {
      const delta = Date.now() - lastSeenRef.current;
      if (delta > 600 && !paused) setPaused(true);
    }, 250);

    return () => {
      if (seenTimerRef.current) {
        clearInterval(seenTimerRef.current);
      }
    };
  }, [paused]);

  const handleAnchorFound = () => {
    lastSeenRef.current = Date.now();
    setPaused(false);
  };

  const handleAnchorUpdated = (anchor: any) => {
    // When not visible, Viro reports "lastKnownPose".
    const tm = (anchor?.trackingMethod || '').toLowerCase();
    const isVisibleNow = tm !== 'lastknownpose';

    if (isVisibleNow) {
      lastSeenRef.current = Date.now();
      if (paused) setPaused(false);
    }
    // If not visible, we do nothing here; the timer will pause it after the threshold.
  };

  return (
    <ViroARScene>
      <ViroARImageMarker
        target="campaignMarker"
        onAnchorFound={handleAnchorFound}
        onAnchorUpdated={handleAnchorUpdated}
        // onAnchorRemoved may not fire reliably; we rely on the timer.
      >
        <ViroAmbientLight color="#ffffff" intensity={700} />

        {/* Fit the video roughly to your marker (adjust height to your video aspect) */}
        <ViroVideo
          ref={videoRef}
          source={{ uri: VIDEO_URL }}
          loop={true}
          paused={paused}
          // Place on the marker plane, centered
          position={[0, 0, 0]}
          rotation={[0, 0, 0]}
          width={MARKER_WIDTH_M * 0.95}
          height={MARKER_WIDTH_M * 0.95 * aspectRatio} // assuming 16:9 video; tweak if needed
          // No billboard here so it stays glued to the marker
          onError={e => console.warn('Video error', e.nativeEvent)}
          transformBehaviors={['billboard']}
        />
      </ViroARImageMarker>
    </ViroARScene>
  );
};

export default function App() {
  return (
    <ViroARSceneNavigator
      autofocus
      initialScene={{ scene: MRScene }}
      style={styles.flex1}
    />
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
});
