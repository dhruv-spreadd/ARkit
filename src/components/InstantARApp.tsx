import React, { useEffect, useRef, useState } from 'react';
import {
  ViroARScene,
  ViroARSceneNavigator,
  ViroARImageMarker,
  ViroVideo,
  ViroAmbientLight,
  ViroText,
} from '@reactvision/react-viro';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import {
  sendAnalytics,
  createTrackingTargets,
  getVideoAspectRatio,
  API_BASE,
  MARKER_CODE,
} from '../shared/ARLogic';
import ErrorBoundary from './ErrorBoundary';

const InstantMRScene = (props: any) => {
  const { markerData, onMarkerFound, onMarkerLost } = props;

  const videoRef = useRef<any>(null);
  const [paused, setPaused] = useState<boolean>(true);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const lastSeenRef = useRef<number>(Date.now());

  // Validate markerData before proceeding
  if (!markerData) {
    console.log('No marker data provided to InstantMRScene');
    return null;
  }

  // Additional validation
  if (
    !markerData.markerImageUrl ||
    !markerData.videoUrl ||
    !markerData.videoDimensions ||
    !markerData.physicalWidth
  ) {
    console.error('Invalid marker data structure:', markerData);
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Invalid marker data</Text>
      </View>
    );
  }

  const { markerImageUrl, videoUrl, videoDimensions, physicalWidth } =
    markerData;
  const aspectRatio = getVideoAspectRatio(videoDimensions);

  useEffect(() => {
    createTrackingTargets(markerImageUrl, physicalWidth);
  }, [markerData]);

  const handleAnchorFound = () => {
    lastSeenRef.current = Date.now();
    setPaused(false);
    setShowPreview(true);
    onMarkerFound?.();
    sendAnalytics('instant_app_preview_start');
  };

  return (
    <ViroARScene
      onAnchorFound={handleAnchorFound}
      onTrackingUpdated={(anchor: any) => {
        const tm = (anchor?.trackingMethod || '').toLowerCase();
        const isVisibleNow = tm !== 'lastknownpose';

        if (isVisibleNow) {
          lastSeenRef.current = Date.now();
          if (paused) {
            onMarkerFound?.();
            setPaused(false);
            setShowPreview(true);
          }
        } else {
          // If not tracking, consider anchor lost
          if (!paused) {
            setPaused(true);
            setShowPreview(false);
            onMarkerLost?.();
          }
        }
      }}
    >
      <ViroAmbientLight intensity={0.5} />
      <ViroARImageMarker target="campaignMarker">
        {showPreview ? (
          <>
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
                sendAnalytics('instant_app_video_start');
              }}
            />
            <ViroText
              text="Tap to install full app"
              scale={[0.1, 0.1, 0.1]}
              position={[0, (-physicalWidth * aspectRatio) / 2 - 0.05, 0]}
              style={styles.installText}
            />
          </>
        ) : (
          <ViroText
            text="Point camera at marker"
            scale={[0.1, 0.1, 0.1]}
            position={[0, 0, 0]}
            style={styles.instructionText}
          />
        )}
      </ViroARImageMarker>
    </ViroARScene>
  );
};

const InstantARApp = () => {
  console.log('🚀 InstantARApp component initializing...');
  const [markerData, setMarkerData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEssentialData = async () => {
    try {
      setLoading(true);
      console.log(
        'Fetching instant app marker data from:',
        `${API_BASE}/${MARKER_CODE}`,
      );

      // Fetch minimal data needed for instant app
      const response = await fetch(`${API_BASE}/${MARKER_CODE}`);

      console.log(
        'Instant app response status:',
        response.status,
        response.statusText,
      );
      console.log(
        'Instant app response headers:',
        Object.fromEntries(response.headers.entries()),
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type');
      console.log('Instant app Content-Type:', contentType);

      if (!contentType || !contentType.includes('application/json')) {
        throw new Error(
          `Expected JSON but got ${contentType || 'unknown content type'}`,
        );
      }

      const json = await response.json();
      console.log('Instant app raw API response:', json);

      // Transform the data to match the expected structure (like in App_backup.tsx)
      const transformedData = {
        markerImageUrl: json.thumbnailUrl,
        videoUrl: json.contentUrl,
        videoDimensions: json.videoDimensions,
        physicalWidth: json.physicalWidth || 1,
      };

      console.log('Instant app transformed marker data:', transformedData);

      // Validate the transformed data structure
      if (!transformedData || typeof transformedData !== 'object') {
        throw new Error('Invalid data structure received');
      }

      // Check for required fields in transformed data
      const requiredFields = [
        'markerImageUrl',
        'videoUrl',
        'videoDimensions',
        'physicalWidth',
      ];
      const missingFields = requiredFields.filter(
        field => !transformedData[field as keyof typeof transformedData],
      );

      if (missingFields.length > 0) {
        throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
      }

      console.log('Data validation passed, setting marker data');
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

  useEffect(() => {
    console.log(
      '📱 InstantARApp useEffect triggered, calling fetchEssentialData...',
    );
    // For instant app, we might want to pre-load essential data
    fetchEssentialData().catch((err: any) => {
      console.error('Failed to fetch essential data:', err);
      setError('Failed to load AR experience');
      setLoading(false);
    });
  }, []);

  // Wrap the entire app in ErrorBoundary
  return (
    <ErrorBoundary>
      <InstantARAppContent
        markerData={markerData}
        loading={loading}
        error={error}
        setError={setError}
        setLoading={setLoading}
        fetchEssentialData={fetchEssentialData}
      />
    </ErrorBoundary>
  );
};

// Separate the content to avoid re-rendering issues
const InstantARAppContent = ({
  markerData,
  loading,
  error,
  setError,
  setLoading,
  fetchEssentialData,
}: any) => {
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading Instant AR Experience...</Text>
        <Text style={styles.subText}>
          Point your camera at a marker to start
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Unable to load AR experience</Text>
        <TouchableOpacity
          onPress={fetchEssentialData}
          style={styles.retryButton}
        >
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  try {
    return (
      <ViroARSceneNavigator
        initialScene={{
          scene: () => (
            <InstantMRScene
              markerData={markerData}
              onMarkerFound={() => console.log('Marker found in instant app!')}
              onMarkerLost={() => console.log('Marker lost in instant app!')}
            />
          ),
        }}
        style={styles.arContainer}
      />
    );
  } catch (err) {
    console.error('Error rendering AR scene:', err);
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Error rendering AR scene</Text>
        <TouchableOpacity
          onPress={() => {
            setError(null);
            setLoading(true);
            fetchEssentialData().catch((err: any) => {
              console.error('Retry failed:', err);
              setError('Failed to load AR experience');
              setLoading(false);
            });
          }}
          style={styles.retryButton}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }
};

const styles = StyleSheet.create({
  arContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  loadingText: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  subText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  installText: {
    fontFamily: 'Arial',
    fontSize: 20,
    color: '#007AFF',
    textAlign: 'center',
  },
  instructionText: {
    fontFamily: 'Arial',
    fontSize: 18,
    color: '#333',
    textAlign: 'center',
  },
});

export default InstantARApp;
