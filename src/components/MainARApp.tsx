import React, { useEffect, useRef, useState } from 'react';
import {
  ViroARScene,
  ViroARSceneNavigator,
  ViroARImageMarker,
  ViroVideo,
  ViroAmbientLight,
} from '@reactvision/react-viro';
import { StyleSheet, ActivityIndicator, Text, Image, View } from 'react-native';
import {
  sendAnalytics,
  createTrackingTargets,
  getVideoAspectRatio,
  API_BASE,
  MARKER_CODE,
} from '../shared/ARLogic';

const MRScene = (props: any) => {
  const { markerData, onMarkerFound, onMarkerLost } = props;

  const videoRef = useRef<any>(null);
  const [paused, setPaused] = useState<boolean>(true);
  const lastSeenRef = useRef<number>(Date.now());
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
    const isVisibleNow = tm !== 'lastknownpose';

    if (isVisibleNow) {
      lastSeenRef.current = Date.now();
      if (paused) {
        onMarkerFound?.();
        setPaused(false);
      }
    }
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
          onBufferEnd={() => {
            console.log('Video started');
            sendAnalytics('scan');
          }}
        />
      </ViroARImageMarker>
    </ViroARScene>
  );
};

const MainARApp = () => {
  const [markerData, setMarkerData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Fetch marker data from your API
    fetchMarkerData();
  }, []);

  const fetchMarkerData = async () => {
    try {
      setLoading(true);
      console.log('Fetching marker data from:', `${API_BASE}/${MARKER_CODE}`);

      const response = await fetch(`${API_BASE}/${MARKER_CODE}`);

      console.log('Response status:', response.status, response.statusText);
      console.log(
        'Response headers:',
        Object.fromEntries(response.headers.entries()),
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type');
      console.log('Content-Type:', contentType);

      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(
          `Expected JSON but got ${contentType || 'unknown content type'}`,
        );
      }

      const json = await response.json();
      console.log('Raw API response:', json);

      // Transform the data to match the expected structure (like in App_backup.tsx)
      const transformedData = {
        markerImageUrl: json.thumbnailUrl,
        videoUrl: json.contentUrl,
        videoDimensions: json.videoDimensions,
        physicalWidth: json.physicalWidth || 1,
      };

      console.log('Transformed marker data:', transformedData);
      setMarkerData(transformedData);
    } catch (err) {
      console.error('API Error:', err);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to fetch marker data');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0000ff" />
        <Text>Loading AR Experience...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Error: {error}</Text>
        <Text onPress={fetchMarkerData} style={styles.retryText}>
          Tap to retry
        </Text>
      </View>
    );
  }

  return (
    <ViroARSceneNavigator
      initialScene={{
        scene: () => (
          <MRScene
            markerData={markerData}
            onMarkerFound={() => console.log('Marker found!')}
            onMarkerLost={() => console.log('Marker lost!')}
          />
        ),
      }}
      style={styles.arContainer}
    />
  );
};

const styles = StyleSheet.create({
  arContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: 'red',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryText: {
    fontSize: 16,
    color: 'blue',
    textDecorationLine: 'underline',
  },
});

export default MainARApp;
