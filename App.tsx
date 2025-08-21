import React, { useEffect, useRef, useState } from 'react';
import {
  ViroARScene,
  ViroARSceneNavigator,
  ViroARImageMarker,
  ViroVideo,
  ViroARTrackingTargets,
  ViroAmbientLight,
} from '@reactvision/react-viro';
import { StyleSheet, ActivityIndicator, Text, Image, View } from 'react-native';
import {
  sendAnalytics,
  createTrackingTargets,
  getVideoAspectRatio,
  API_BASE,
  MARKER_CODE,
} from './src/shared/ARLogic';

const MRScene = (props: any) => {
  const { markerData, onMarkerFound, onMarkerLost } = props;

  const videoRef = useRef(null);
  const [paused, setPaused] = useState(true);
  const lastSeenRef = useRef(Date.now());
  const seenTimerRef = useRef<NodeJS.Timeout | null>(null);
  const playStartRef = useRef<number | null>(null);

  if (!markerData) return null;

  const { markerImageUrl, videoUrl, videoDimensions, physicalWidth } =
    markerData;
  const aspectRatio = getVideoAspectRatio(videoDimensions);

  useEffect(() => {
    createTrackingTargets(markerImageUrl, physicalWidth);
  }, [markerData]);

  useEffect(() => {
    // heartbeat
    seenTimerRef.current = setInterval(() => {
      const delta = Date.now() - lastSeenRef.current;
      if (delta > 600 && !paused) {
        setPaused(true);
        onMarkerLost?.();
      }
    }, 250);

    return () => {
      if (seenTimerRef.current) clearInterval(seenTimerRef.current);

      // cleanup analytics
      if (playStartRef.current) {
        const duration = (Date.now() - playStartRef.current) / 1000;
        console.log('Video stopped playing');
        sendAnalytics('video_end', { playTime: duration });
      }
    };
  }, [paused]);

  const handleAnchorFound = () => {
    lastSeenRef.current = Date.now();
    setPaused(false);
    onMarkerFound?.();
    if (!playStartRef.current) {
      playStartRef.current = Date.now();
      sendAnalytics('video_play');
    }
  };

  const handleAnchorUpdated = (anchor: any) => {
    const tm = (anchor?.trackingMethod || '').toLowerCase();
    if (tm.includes('tracking') || tm.includes('marker')) {
      lastSeenRef.current = Date.now();
    } else {
      // If not tracking, consider anchor lost
      if (!paused) {
        setPaused(true);
        onMarkerLost?.();
      }
    }
  };

  const handleVideoStart = () => {
    sendAnalytics('scan');
  };

  return (
    <ViroARScene
      onTrackingUpdated={handleAnchorUpdated}
      onAnchorFound={handleAnchorFound}
    >
      <ViroAmbientLight intensity={0.5} />
      <ViroARImageMarker target="campaignMarker">
        <ViroVideo
          ref={videoRef}
          source={{ uri: videoUrl }}
          loop
          paused={paused}
          position={[0, 0, 0]}
          rotation={[0, 0, 0]}
          width={physicalWidth * 0.95}
          height={physicalWidth * 0.95 * aspectRatio}
          transformBehaviors={['billboard']}
          onError={e => console.warn('Video error', e.nativeEvent)}
          onBufferStart={() => console.log('Buffering...')}
          onBufferEnd={handleVideoStart}
        />
      </ViroARImageMarker>
    </ViroARScene>
  );
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [markerData, setMarkerData] = useState<any>(null);
  const [overlayVisible, setOverlayVisible] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`${API_BASE}/${MARKER_CODE}`);
        const json = await res.json();

        setMarkerData({
          markerImageUrl: json.thumbnailUrl,
          videoUrl: json.contentUrl,
          videoDimensions: json.videoDimensions,
          physicalWidth: json.physicalWidth || 1,
        });
      } catch (err) {
        console.error('Failed to fetch marker data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <View
        style={[
          styles.flex1,
          { justifyContent: 'center', alignItems: 'center' },
        ]}
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!markerData) {
    return (
      <View
        style={[
          styles.flex1,
          { justifyContent: 'center', alignItems: 'center' },
        ]}
      >
        <Text style={{ color: 'white' }}>Failed to load marker data</Text>
      </View>
    );
  }

  return (
    <View style={styles.flex1}>
      <ViroARSceneNavigator
        autofocus
        initialScene={{
          scene: () => (
            <MRScene
              markerData={markerData}
              onMarkerFound={() => setOverlayVisible(false)}
              onMarkerLost={() => setOverlayVisible(true)}
            />
          ),
        }}
        style={styles.flex1}
      />
      {overlayVisible && (
        <View style={styles.overlay}>
          <Text style={styles.scanText}>SCAN THIS IMAGE</Text>
          <Image
            source={{ uri: markerData.markerImageUrl }}
            style={styles.scanFrame}
            resizeMode="contain"
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  scanText: {
    position: 'absolute',
    bottom: 30,
    fontSize: 18,
    fontWeight: '600',
    color: 'white',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  scanFrame: {
    width: 250,
    height: 250,
    opacity: 0.9,
  },
});
